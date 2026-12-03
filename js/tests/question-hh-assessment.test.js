import assert from 'node:assert/strict';
import test from 'node:test';
import { chatQuestionTurn } from '../src/automation/question-chat-turn.js';
import { planAutomation } from '../src/automation/automations.js';
import { learnAnswerRules } from '../src/automation/question-learning.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { createMemoryStore } from '../src/storage/universal.js';
import {
  assertQuestionLinkDelivery,
  assertQuestionLinkSurfaces,
} from './helpers/question-links-integration.mjs';

import {
  action,
  assessment,
  automation,
  changed,
  chat,
  message,
  question,
  rule,
  url,
} from '../../experiments/issue-56/question-hh-assessment-fixture.mjs';

const plan = (incoming) =>
  planAutomation([rule, incoming], automation, {
    self: ['me'],
    targets: [{ source: 'hh', chat }],
  });

test('imported HH assessment actions require review and changing only the destination invalidates it', async () => {
  const incoming = message(assessment([action(url)]));
  assert.equal(incoming.body, question);
  assert.deepEqual(incoming.links, [url]);
  const [draft] = plan(incoming).drafts;
  assert.equal(draft.answer.requiresReview, true);
  assert.deepEqual(draft.answer.turn.messages[0].links, [url]);

  const store = createMemoryStore();
  await store.putMany([rule, automation, incoming]);
  const validate = () =>
    validateAnswerDraft(store, automation, draft, { reviewed: true });
  assert.equal((await validate()).ok, true);
  await store.put(message(assessment([action(changed)])));
  assert.equal((await validate()).code, 'answer-changed');
  await store.put(message([]));
  assert.equal((await validate()).code, 'answer-changed');

  const { links: _current, ...historical } = incoming;
  assert.deepEqual(sourceMessageLinkProperties(historical), { links: [url] });
  assert.deepEqual(
    sourceMessageLinkProperties({ ...historical, links: [changed] }),
    {
      links: null,
    }
  );
});

test('HH assessment evidence is bounded and keeps unavailable actions separate from ordinary questions', () => {
  for (const assessments of [
    null,
    {},
    assessment([]),
    assessment([{ ...action(undefined), enabled: false }]),
    assessment([action('javascript:alert(1)')]),
    assessment([action('https://user@hh.ru/applicant/assessment/123')]),
    assessment(Array.from({ length: 21 }, () => action(url))),
  ]) {
    const incoming = message(assessments);
    assert.equal(incoming.links, null);
    assert.equal(
      chatQuestionTurn([incoming]).reason,
      'question-turn-unavailable'
    );
    assert.equal(plan(incoming).drafts.length, 0);
  }
  for (const absent of [undefined, []]) {
    const incoming = message(absent);
    assert.equal(incoming.links, undefined);
    assert.equal(plan(incoming).drafts[0].answer.requiresReview, false);
  }
  assert.deepEqual(
    message(assessment([action(url), { ...action(changed), enabled: false }]))
      .links,
    [url, changed]
  );
});

test('a private HH assessment destination cannot teach a reusable answer', () => {
  const plain = message([]);
  const privateQuestion = message(assessment([action(`${url}&token=fixture`)]));
  const reply = {
    ...plain,
    id: 'msg:hh:22',
    body: 'Five years.',
    raw: undefined,
    sender: 'me',
    outgoing: true,
    timestamp: '2026-03-20T12:01:00Z',
  };
  assert.equal(learnAnswerRules([plain, reply]).length, 1);
  assert.deepEqual(learnAnswerRules([privateQuestion, reply]), []);
});

test('HH assessment reviews share CLI and both Lino formats and never dispatch without confirmation', async () => {
  const incoming = message(assessment([action(url)]));
  const store = createMemoryStore();
  await store.putMany([rule, automation, incoming]);
  await assertQuestionLinkSurfaces({
    store,
    automation,
    target: url,
    chat: `hh:${chat}`,
  });
  await assertQuestionLinkDelivery({
    message: incoming,
    rule,
    configuration: automation,
    requiresReview: true,
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { chatQuestionTurn } from '../src/automation/question-chat-turn.js';
import { planAutomation } from '../src/automation/automations.js';
import { learnAnswerRules } from '../src/automation/question-learning.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { createXLive, xSource, xUpdatesToLinks } from '../src/sources/x.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { assertQuestionLinkSurfaces } from './helpers/question-links-integration.mjs';

import {
  archiveMessage,
  automation,
  changed,
  chat,
  liveMessage,
  question,
  rule,
  short,
  url,
} from '../../experiments/issue-56/question-x-links-fixture.mjs';

const plan = (incoming) =>
  planAutomation([rule, incoming], automation, {
    self: ['41'],
    targets: [{ source: 'x', chat }],
  });

test('the X archive retains an expanded destination outside its question text', async () => {
  const incoming = await archiveMessage([{ url: short, expanded: url }]);
  assert.equal(incoming.body, question);
  assert.deepEqual(incoming.links, [url]);
  const [draft] = plan(incoming).drafts;
  assert.equal(draft.answer.requiresReview, true);

  const store = createMemoryStore();
  await store.putMany([rule, automation, incoming]);
  await assertQuestionLinkSurfaces({
    store,
    automation,
    target: url,
    chat: `x:${chat}`,
  });
  const validate = () =>
    validateAnswerDraft(store, automation, draft, { reviewed: true });
  assert.equal((await validate()).ok, true);
  await store.put(await archiveMessage([{ url: short, expanded: changed }]));
  assert.equal((await validate()).code, 'answer-changed');
  await store.put(await archiveMessage([]));
  assert.equal((await validate()).code, 'answer-changed');

  const shown = await archiveMessage(
    [{ url: short, expanded: url }],
    `See ${short}`
  );
  assert.equal(shown.body, `See ${url}`);
});

test('X revalidates live URL entities and holds malformed destinations', async () => {
  const live = liveMessage({ urls: [{ url: short, expanded_url: url }] });
  assert.deepEqual(live.links, [url]);
  assert.equal(plan(live).drafts[0].answer.requiresReview, true);
  const { links: _current, ...historical } = live;
  assert.deepEqual(sourceMessageLinkProperties(historical), { links: [url] });
  assert.deepEqual(
    sourceMessageLinkProperties({ ...historical, links: [changed] }),
    { links: null }
  );
  const post = xUpdatesToLinks([
    {
      id: '22',
      text: question,
      entities: {
        urls: [{ url: short, expanded_url: url, unwound_url: changed }],
      },
    },
  ])[0];
  assert.deepEqual(post.links, [url, changed]);
  const [archivedPost] = await xSource.parseArchive({
    tweets: [
      {
        tweet: {
          id_str: '22',
          full_text: question,
          entities: { urls: [{ url: short, expanded_url: url }] },
        },
      },
    ],
  });
  assert.equal(archivedPost.body, question);
  assert.deepEqual(archivedPost.links, [url]);
  const legacy = liveMessage(undefined, {
    text: undefined,
    message_create: {
      message_data: {
        text: question,
        entities: { urls: [{ url: short, expanded_url: url }] },
      },
    },
  });
  assert.equal(legacy.body, question);
  assert.deepEqual(legacy.links, [url]);

  for (const bad of [
    false,
    [{ url: short, expanded: 'https://host@site.example/path' }],
    [{ url: short, expanded: 'https://@site.example/path' }],
    [{ url: short, expanded: 'https:///site.example/path' }],
    [{ url: short, expanded: 'javascript:alert(1)' }],
    Array.from({ length: 21 }, () => ({ url: short, expanded: url })),
  ]) {
    const incoming = await archiveMessage(bad);
    assert.equal(incoming.links, null);
    assert.equal(
      chatQuestionTurn([incoming]).reason,
      'question-turn-unavailable'
    );
  }

  assert.equal(
    liveMessage({ urls: [{ url: short, expanded_url: false }] }).links,
    null
  );
  assert.equal(liveMessage({ urls: null }).links, undefined);
  assert.equal(
    plan(liveMessage(undefined)).drafts[0].answer.requiresReview,
    false
  );
});

test('a private X URL entity cannot teach a reusable answer', async () => {
  const plain = await archiveMessage([]);
  const incoming = await archiveMessage([
    { url: short, expanded: `${url}&token=fixture` },
  ]);
  const reply = {
    ...plain,
    id: 'msg:x:23',
    body: 'Five years.',
    raw: undefined,
    sender: '41',
    outgoing: true,
    timestamp: '2026-03-20T12:01:00Z',
  };
  assert.equal(learnAnswerRules([plain, reply]).length, 1);
  assert.deepEqual(learnAnswerRules([incoming, reply]), []);
});

test('X requests entities when loading DMs and public mentions', async () => {
  const requests = [];
  const adapter = createXLive({
    userId: '41',
    accessToken: 'fixture-token',
    fetchImpl: async (value) => {
      requests.push(new URL(value));
      return globalThis.Response.json({ data: [] });
    },
  });
  await adapter.pullMessages();
  assert.equal(requests.length, 2);
  assert.ok(
    requests[0].searchParams
      .get('dm_event.fields')
      .split(',')
      .includes('entities')
  );
  assert.ok(
    requests[1].searchParams.get('tweet.fields').split(',').includes('entities')
  );
});

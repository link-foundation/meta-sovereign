import assert from 'node:assert/strict';
import test from 'node:test';
import { chatQuestionTurn } from '../src/automation/question-chat-turn.js';
import { planAutomation } from '../src/automation/automations.js';
import { learnAnswerRules } from '../src/automation/question-learning.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { linkedinPostsToLinks } from '../src/sources/linkedin.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { assertQuestionLinkSurfaces } from './helpers/question-links-integration.mjs';

import {
  archiveMessage,
  automation,
  chat,
  question,
  rule,
  source,
  target,
} from '../../experiments/issue-56/question-linkedin-links-fixture.mjs';

const revised = target.replace('One', 'Two');
const articleTarget = 'https://lnkd.in/eabXpqi';
const plan = (incoming) =>
  planAutomation([rule, incoming], automation, {
    self: ['Me'],
    targets: [{ source, chat }],
  });

test('LinkedIn archive attachments hold matching automatic answers and revalidate the exact URL', async () => {
  const incoming = await archiveMessage(target);
  assert.equal(incoming.body, question);
  assert.deepEqual(incoming.links, [target]);
  assert.equal(incoming.attachments[0].url, target);
  const [draft] = plan(incoming).drafts;
  assert.equal(draft.answer.requiresReview, true);

  const store = createMemoryStore();
  await store.putMany([rule, automation, incoming]);
  await assertQuestionLinkSurfaces({
    store,
    automation,
    target,
    chat: `${source}:${chat}`,
  });
  const validate = () =>
    validateAnswerDraft(store, automation, draft, { reviewed: true });
  assert.equal((await validate()).ok, true);
  await store.put(await archiveMessage(revised));
  assert.equal((await validate()).code, 'answer-changed');
  await store.put(await archiveMessage(''));
  assert.equal((await validate()).code, 'answer-changed');
  assert.equal(
    plan(await archiveMessage('')).drafts[0].answer.requiresReview,
    false
  );
});

test('LinkedIn preserves multiple destinations in order and holds unavailable attachments safely', async () => {
  const multiple = await archiveMessage(`${target}; ${revised}`);
  assert.deepEqual(multiple.links, [target, revised]);
  const { links: _current, ...historical } = multiple;
  assert.deepEqual(sourceMessageLinkProperties(historical), {
    links: [target, revised],
  });
  assert.deepEqual(
    sourceMessageLinkProperties({ ...historical, links: [revised] }),
    { links: null }
  );
  for (const bad of [
    false,
    'assignment.pdf',
    'https://user@example.test/assignment',
    'https:///example.test/x',
    `${target};${revised}`,
    `${target} assignment.pdf`,
    Array(21).fill(target).join(' '),
  ]) {
    const message = await archiveMessage(bad);
    assert.equal(message.links, null);
    assert.equal(
      chatQuestionTurn([message]).reason,
      'question-turn-unavailable'
    );
    assert.equal(plan(message).drafts.length, 0);
  }
});

test('LinkedIn public post normalization retains only the documented article destination', () => {
  const post = {
    id: 'urn:li:share:21',
    author: 'urn:li:person:7',
    commentary: question,
  };
  const linksFor = (content) =>
    linkedinPostsToLinks({ elements: [{ ...post, content }] })[0];
  const linked = linksFor({
    article: {
      source: articleTarget,
      title: 'Assignment',
      thumbnail: 'urn:li:image:9',
    },
  });
  assert.equal(linked.body, question);
  assert.equal(linked.chat, 'feed:urn:li:person:7');
  assert.deepEqual(linked.links, [articleTarget]);
  assert.equal(linksFor({ article: { title: 'Missing source' } }).links, null);
  assert.equal(linksFor({ media: { id: 'urn:li:image:9' } }).links, undefined);
});

test('private LinkedIn attachment access URLs cannot teach reusable answers', async () => {
  const plain = await archiveMessage('');
  const incoming = await archiveMessage(`${target}&token=fixture`);
  const reply = {
    ...plain,
    id: 'msg:linkedin:outgoing',
    body: 'Yes, I can.',
    sender: 'Me',
    outgoing: true,
    timestamp: new Date(Date.parse(plain.timestamp) + 1000).toISOString(),
  };
  assert.equal(learnAnswerRules([plain, reply]).length, 1);
  assert.deepEqual(learnAnswerRules([incoming, reply]), []);
});

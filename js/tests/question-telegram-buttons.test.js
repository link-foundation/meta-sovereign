import test from 'node:test';
import assert from 'node:assert/strict';
import { planAutomation } from '../src/automation/automations.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { createMemoryStore } from '../src/storage/universal.js';
import {
  assertQuestionLinkDelivery,
  assertQuestionLinkSurfaces,
} from './helpers/question-links-integration.mjs';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from '../../experiments/issue-56/question-api-links-fixture.mjs';
import {
  seedTelegramButtonStore,
  telegramButtonMessage,
} from '../../experiments/issue-56/question-telegram-buttons-fixture.mjs';

const plan = (message) =>
  planAutomation([apiLinkRule, message], apiLinkAutomation, {
    self: ['me'],
    targets: [{ source: 'telegram', chat: '7' }],
  });

for (const kind of ['bot', 'caption', 'legacy', 'current', 'archive']) {
  test(`Telegram ${kind} button destinations hold exact matches for review`, async () => {
    const message = await telegramButtonMessage(kind);
    const [draft] = plan(message).drafts;
    assert.equal(draft.answer.match, 'exact');
    assert.equal(draft.answer.requiresReview, true);
    assert.deepEqual(draft.answer.turn.messages[0].links, [apiLink.first]);

    const store = createMemoryStore();
    await store.put(message);
    assert.equal(
      (
        await validateAnswerDraft(store, apiLinkAutomation, draft, {
          reviewed: true,
        })
      ).ok,
      true
    );
    await store.put(await telegramButtonMessage(kind, apiLink.second));
    assert.equal(
      (
        await validateAnswerDraft(store, apiLinkAutomation, draft, {
          reviewed: true,
        })
      ).code,
      'answer-changed'
    );
    assert.equal(
      plan(await telegramButtonMessage(kind, 'http://')).drafts.length,
      0
    );
  });
}

test('Telegram Bot API preserves URL actions in keyboard order without reading opaque callback data', async () => {
  const message = await telegramButtonMessage('bot');
  const deepLink = 'tg://resolve?domain=example_test&start=MixedCase';
  const callback = { text: 'Callback', callback_data: apiLink.second };
  const markup = (rows) => ({
    ...message,
    raw: { ...message.raw, reply_markup: { inline_keyboard: rows } },
  });
  const reviewed = markup([
    [callback, { text: 'Open', url: deepLink }],
    [{ text: 'Sign in', login_url: { url: apiLink.first } }],
    [{ text: 'View', web_app: { url: apiLink.first } }],
  ]);
  assert.deepEqual(sourceMessageLinkProperties(reviewed), {
    links: [deepLink, apiLink.first, apiLink.first],
  });
  assert.deepEqual(sourceMessageLinkProperties(markup([[callback]])), {});
  assert.equal(
    plan(markup([[callback]])).drafts[0].answer.requiresReview,
    false
  );
  assert.deepEqual(
    sourceMessageLinkProperties({
      ...message,
      raw: {
        ...message.raw,
        reply_markup: {
          keyboard: [
            ['Plain text', { text: 'View', web_app: { url: apiLink.first } }],
          ],
        },
      },
    }),
    { links: [apiLink.first] }
  );
  for (const rows of [
    [[]],
    [null],
    [[{ text: 'Sign in', login_url: {} }]],
    [[{ ...callback, url: deepLink }]],
    [[{ text: 'Open', url: 'tg://account@example' }]],
    [Array(129).fill(callback)],
  ]) {
    assert.deepEqual(sourceMessageLinkProperties(markup(rows)), {
      links: null,
    });
  }
});

test('Telegram button destinations use the shared CLI, both Lino encodings and confirmed delivery', async () => {
  await assertQuestionLinkSurfaces({
    store: await seedTelegramButtonStore(),
    automation: apiLinkAutomation,
    target: apiLink.first,
  });
  await assertQuestionLinkDelivery({
    message: await telegramButtonMessage('current'),
    rule: apiLinkRule,
    configuration: apiLinkAutomation,
    requiresReview: true,
  });
});

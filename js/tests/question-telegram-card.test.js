import assert from 'node:assert/strict';
import test from 'node:test';
import { planAutomation } from '../src/automation/automations.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from '../../experiments/issue-56/question-api-links-fixture.mjs';
import {
  seedTelegramCardStore,
  telegramCardTargets as targets,
  telegramCardTurn,
} from '../../experiments/issue-56/question-telegram-card-fixture.mjs';
import {
  assertQuestionLinkDelivery,
  assertQuestionLinkSurfaces,
} from './helpers/question-links-integration.mjs';

const plan = (...messages) =>
  planAutomation([apiLinkRule, ...messages], apiLinkAutomation, {
    self: ['me'],
    targets: [{ source: 'telegram', chat: '7' }],
  });

test('Telegram native contact cards add review destinations to the next question', async () => {
  for (const kind of ['bot', 'mtproto', 'archive']) {
    const [card, question] = await telegramCardTurn(kind);
    const expected = kind === 'archive' ? targets.slice(0, 1) : targets;
    assert.deepEqual(
      sourceMessageLinkProperties(card),
      { links: expected },
      kind
    );
    assert.equal(plan(card).drafts.length, 0, kind);
    assert.equal(plan(question).drafts[0].answer.requiresReview, false, kind);
    const [draft] = plan(card, question).drafts;
    assert.equal(draft.answer.requiresReview, true, kind);
    assert.deepEqual(draft.answer.turn.messages[0].links, expected, kind);
    const store = await seedTelegramCardStore([card, question]);
    const verify = () =>
      validateAnswerDraft(store, apiLinkAutomation, draft, { reviewed: true });
    assert.equal((await verify()).ok, true, kind);
    const [changed] = await telegramCardTurn(
      kind,
      kind === 'archive' ? { phone: '+12025550147' } : { url: apiLink.second }
    );
    await store.put(changed);
    assert.equal((await verify()).code, 'answer-changed', kind);
  }
});

test('Telegram reviews contact cards in the CLI and both Lino encodings', async () => {
  const [card, question] = await telegramCardTurn('bot');
  await assertQuestionLinkSurfaces({
    store: await seedTelegramCardStore([card, question]),
    automation: apiLinkAutomation,
    targets,
  });
  await assertQuestionLinkDelivery({
    message: question,
    history: [card],
    rule: apiLinkRule,
    configuration: apiLinkAutomation,
    requiresReview: true,
  });
});

test('unverified Telegram cards prevent reuse of the following approved answer', async () => {
  const urlWithUserInfo = new URL('https://example.test/');
  urlWithUserInfo.username = 'fixture-user';
  urlWithUserInfo.password = 'fixture-password';
  for (const [kind, changes] of [
    ['bot', { card: 'BEGIN:VCARD' }],
    ['bot', { card: 'x'.repeat(65_537) }],
    ['bot', { url: urlWithUserInfo.href }],
    ['bot', { url: 'https://example.test/\r\nIMPP:sip:team@example.test' }],
    ['mtproto', { phone: '+12025550146 ext 12' }],
    ['archive', { sidecar: { contact_vcard: 'contacts/contact_1.vcf' } }],
    ['archive', { sidecar: { contact_vcard_file_size: 500 } }],
  ]) {
    const [card, question] = await telegramCardTurn(kind, changes);
    assert.deepEqual(sourceMessageLinkProperties(card), { links: null }, kind);
    assert.equal(plan(card, question).drafts.length, 0, kind);
  }
});

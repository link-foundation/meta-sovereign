import test from 'node:test';
import assert from 'node:assert/strict';
import { planAutomation } from '../src/automation/automations.js';
import { validateAnswerDraft } from '../src/automation/question-store.js';
import { sourceMessageLinkProperties } from '../src/sources/message-text-links.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { assertQuestionLinkSurfaces } from './helpers/question-links-integration.mjs';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from '../../experiments/issue-56/question-api-links-fixture.mjs';
import {
  anchoredQuestion,
  paragraph,
  plain,
  richTelegramMessage,
  seedTelegramRichStore,
} from '../../experiments/issue-56/question-telegram-rich-fixture.mjs';

const question = plain(apiLink.question);
const plan = (message) =>
  planAutomation([apiLinkRule, message], apiLinkAutomation, {
    self: ['me'],
    targets: [{ source: 'telegram', chat: '7' }],
  });

test('Telegram native rich links participate in exact review and final confirmation', async () => {
  const message = richTelegramMessage([
    paragraph(anchoredQuestion(apiLink.first)),
  ]);
  assert.equal(message.body, apiLink.question);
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
  await store.put(
    richTelegramMessage([paragraph(anchoredQuestion(apiLink.second))])
  );
  assert.equal(
    (
      await validateAnswerDraft(store, apiLinkAutomation, draft, {
        reviewed: true,
      })
    ).code,
    'answer-changed'
  );
});

test('Telegram native rich inline buttons share the same exact destination review', () => {
  const button = {
    className: 'TextButton',
    text: question,
    type: { className: 'InlineButtonTypeWebView', url: apiLink.first },
  };
  assert.deepEqual(
    sourceMessageLinkProperties(richTelegramMessage([paragraph(button)])),
    { links: [apiLink.first] }
  );
});

test('Telegram native rich text retains source order, including internal anchors and contact destinations', () => {
  const message = richTelegramMessage([
    paragraph({
      className: 'TextConcat',
      texts: [
        { className: 'TextUrl', url: '#source', text: plain('Source') },
        {
          className: 'TextEmail',
          email: 'Team@example.test',
          text: plain('Email'),
        },
        { className: 'TextAutoUrl', text: plain('another.example.test/path') },
        anchoredQuestion(apiLink.first),
        anchoredQuestion(apiLink.first),
      ],
    }),
  ]);
  assert.deepEqual(sourceMessageLinkProperties(message), {
    links: [
      '#source',
      'mailto:Team@example.test',
      'https://another.example.test/path',
      apiLink.first,
      apiLink.first,
    ],
  });
  assert.deepEqual(
    sourceMessageLinkProperties({
      ...message,
      raw: { ...message.raw, message: message.body },
    }),
    sourceMessageLinkProperties(message)
  );
});

test('Telegram partial, malformed and stale rich metadata cannot authorize an answer', () => {
  const valid = richTelegramMessage([paragraph(question)]);
  assert.equal(plan(valid).drafts[0].answer.requiresReview, false);
  const malformed = {
    className: 'TextFutureAction',
    url: apiLink.first,
    text: question,
  };
  const variants = [
    richTelegramMessage([paragraph(anchoredQuestion('http://'))]),
    richTelegramMessage([paragraph(malformed)]),
    richTelegramMessage([paragraph(question)], { part: true }),
    { ...valid, raw: { ...valid.raw, message: 'Different plain fallback?' } },
    {
      ...valid,
      raw: {
        ...valid.raw,
        richMessage: {
          ...valid.raw.richMessage,
          blocks: [
            paragraph({
              className: 'TextAutoUrl',
              text: { className: 'TextConcat', texts: 'invalid' },
            }),
          ],
        },
      },
    },
    {
      ...valid,
      raw: {
        ...valid.raw,
        richMessage: {
          ...valid.raw.richMessage,
          blocks: [paragraph(plain('Changed?'))],
        },
      },
    },
  ];
  for (const variant of variants) {
    assert.deepEqual(sourceMessageLinkProperties(variant), { links: null });
    assert.equal(plan(variant).drafts.length, 0);
  }
});

test('Telegram native rich destinations reach the CLI and text and binary Lino', async () => {
  await assertQuestionLinkSurfaces({
    store: await seedTelegramRichStore(),
    automation: apiLinkAutomation,
    target: apiLink.first,
  });
});

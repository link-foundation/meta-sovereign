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
  archivedArticleQuestion,
  archivedCoverQuestion,
  archivedInlineQuestion,
  archivedMapQuestion,
  archivedMediaQuestion,
  archivedQuestion,
  archivedTableQuestion,
  desktopPlain,
  desktopRich,
  importTelegramDesktopRich,
  nativeInlineQuestion,
  nativeMapQuestion,
  paragraph,
  plain,
  richTelegramMessage,
  richInlineQuestion,
  seedTelegramDesktopRichStore,
  seedTelegramInlineStore,
  seedTelegramMapStore,
  seedTelegramRichStore,
  syntheticTelegramMapUrl,
} from '../../experiments/issue-56/question-telegram-rich-fixture.mjs';

const question = plain(apiLink.question);
const plan = (message, rule = apiLinkRule) =>
  planAutomation([rule, message], apiLinkAutomation, {
    self: ['me'],
    targets: [{ source: 'telegram', chat: '7' }],
  });

test('Telegram native and Desktop rich hashtags contribute their visible text once', async () => {
  const rule = { ...apiLinkRule, question: richInlineQuestion };
  for (const message of [
    nativeInlineQuestion(),
    await importTelegramDesktopRich(archivedInlineQuestion()),
  ]) {
    assert.equal(message.body, richInlineQuestion);
    const [draft] = plan(message, rule).drafts;
    assert.equal(draft.answer.match, 'exact');
    assert.equal(draft.answer.requiresReview, false);
  }
  const stale = {
    ...nativeInlineQuestion(),
    body: 'Have you used #Python#Python?',
  };
  assert.deepEqual(sourceMessageLinkProperties(stale), { links: null });
  assert.equal(plan(stale, rule).drafts.length, 0);
});

test('Telegram rich profile labels retain one copy of their text and the exact profile link', () => {
  const id = '9007199254740993';
  const message = richTelegramMessage([
    paragraph({ className: 'TextMentionName', userId: id, text: question }),
  ]);
  assert.equal(message.body, apiLink.question);
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.match, 'exact');
  assert.equal(draft.answer.requiresReview, true);
  assert.deepEqual(draft.answer.turn.messages[0].links, [`tg://user?id=${id}`]);
});

test('Telegram single-copy rich text matches through the CLI and both Lino encodings', async () => {
  await assertQuestionLinkSurfaces({
    store: await seedTelegramInlineStore(),
    automation: apiLinkAutomation,
    targets: [],
    requiresReview: false,
    match: 'exact',
  });
});

test('Telegram localized dates with changing display text stay ineligible for automatic answers', () => {
  const date = { className: 'TextDate', date: 1794700800, text: question };
  const literal = richTelegramMessage([paragraph(date)]);
  assert.equal(literal.body, apiLink.question);
  assert.equal(plan(literal).drafts[0].answer.requiresReview, false);

  const localized = richTelegramMessage([
    paragraph({ ...date, shortDate: true }),
  ]);
  assert.deepEqual(sourceMessageLinkProperties(localized), { links: null });
  assert.equal(plan(localized).drafts.length, 0);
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

test('Telegram native rich text retains an additional request in a cover', () => {
  const prompt = 'Can you send a portfolio?';
  const message = richTelegramMessage([
    paragraph(question),
    { className: 'PageBlockCover', cover: paragraph(plain(prompt)) },
  ]);
  assert.equal(message.body, `${apiLink.question}\n${prompt}`);
  const { drafts } = plan(message);
  assert.equal(
    drafts.some(({ answer }) => !answer.requiresReview),
    false
  );

  const stale = { ...message, body: apiLink.question, links: [] };
  assert.deepEqual(sourceMessageLinkProperties(stale), { links: null });
  assert.equal(plan(stale).drafts.length, 0);
});

test('Telegram native channel titles retain a second visible request', () => {
  const prompt = 'Can you send a portfolio?';
  const message = richTelegramMessage([
    paragraph(question),
    {
      className: 'PageBlockChannel',
      channel: { className: 'ChannelForbidden', id: '8', title: prompt },
    },
  ]);
  assert.equal(message.body, `${apiLink.question}\n${prompt}`);
  assert.equal(
    plan(message).drafts.some(({ answer }) => !answer.requiresReview),
    false
  );
  assert.deepEqual(
    sourceMessageLinkProperties({ ...message, body: apiLink.question }),
    { links: null }
  );
});

test('Telegram native related articles retain the displayed descriptions and original URL', () => {
  const message = richTelegramMessage([
    {
      className: 'PageBlockRelatedArticles',
      title: question,
      articles: [
        {
          className: 'PageRelatedArticle',
          url: apiLink.first,
          title: 'Assignment',
          description: 'Can you send a portfolio?',
          author: 'Hiring team',
        },
      ],
    },
  ]);
  assert.equal(
    message.body,
    `${apiLink.question}\nAssignment\nCan you send a portfolio?\nHiring team`
  );
  assert.deepEqual(sourceMessageLinkProperties(message), {
    links: [apiLink.first],
  });
});

test('Telegram native map actions require review and a zoom edit invalidates the approval', async () => {
  const message = nativeMapQuestion();
  assert.equal(message.body, apiLink.question);
  assert.deepEqual(sourceMessageLinkProperties(message), {
    links: [syntheticTelegramMapUrl],
  });
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.requiresReview, true);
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
  await store.put(nativeMapQuestion(13));
  assert.equal(
    (
      await validateAnswerDraft(store, apiLinkAutomation, draft, {
        reviewed: true,
      })
    ).code,
    'answer-changed'
  );
});

test('Telegram native map destinations reach CLI and both Lino encodings', async () => {
  await assertQuestionLinkSurfaces({
    store: await seedTelegramMapStore(),
    automation: apiLinkAutomation,
    target: syntheticTelegramMapUrl,
  });
});

test('Telegram Desktop map and input map captions retain their derived destinations', async () => {
  for (const type of ['map', 'input_map']) {
    const message = await importTelegramDesktopRich(archivedMapQuestion(type));
    assert.equal(message.body, apiLink.question);
    assert.deepEqual(message.links, [syntheticTelegramMapUrl]);
    assert.equal(plan(message).drafts[0].answer.requiresReview, true);
  }
});

test('Telegram map fields that cannot define a destination make the answer ineligible', async () => {
  const native = nativeMapQuestion();
  const [prompt, block] = native.raw.richMessage.blocks;
  for (const change of [
    { geo: { className: 'GeoPointEmpty' } },
    { geo: { ...block.geo, lat: null } },
    { zoom: '12' },
  ]) {
    const message = richTelegramMessage([prompt, { ...block, ...change }]);
    assert.deepEqual(sourceMessageLinkProperties(message), { links: null });
    assert.equal(plan(message).drafts.length, 0);
  }
  const desktop = archivedMapQuestion();
  const [card] = desktop.blocks;
  for (const geo of [
    { ...card.geo, longitude: 181 },
    { ...card.geo, longitude: null },
    { ...card.geo, longitude: '0' },
    { ...card.geo, source_type: 'input_geo_point' },
    { ...card.geo, href: apiLink.first },
  ]) {
    const message = await importTelegramDesktopRich({
      ...desktop,
      blocks: [{ ...card, geo }],
    });
    assert.equal(message.links, null);
    assert.equal(plan(message).drafts.length, 0);
  }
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
  const profileButton = (userId) =>
    richTelegramMessage([
      paragraph({
        ...button,
        type: { className: 'InlineButtonTypeUserProfile', userId },
      }),
    ]);
  assert.deepEqual(
    sourceMessageLinkProperties(profileButton('9007199254740993')),
    {
      links: ['tg://user?id=9007199254740993'],
    }
  );
  assert.deepEqual(
    sourceMessageLinkProperties(profileButton(Number.MAX_SAFE_INTEGER + 1)),
    {
      links: null,
    }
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

test('Telegram Desktop rich exports retain the visible question and exact hidden destination', async () => {
  const message = await importTelegramDesktopRich(
    archivedQuestion(apiLink.first)
  );
  assert.equal(message.body, apiLink.question);
  assert.deepEqual(message.links, [apiLink.first]);
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.requiresReview, true);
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
    await importTelegramDesktopRich(archivedQuestion(apiLink.second))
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

test('Telegram Desktop rich exports preserve automatic and explicit contacts and distinguish URL and callback buttons', async () => {
  const text = {
    type: 'concat',
    text: [
      { type: 'email', text: desktopPlain('Team@example.test') },
      { type: 'phone', phone: '+1234567890', text: desktopPlain('Call') },
    ],
  };
  const button = (action) => ({ text: desktopPlain('Open'), button: action });
  const message = await importTelegramDesktopRich(
    desktopRich(text, [
      {
        type: 'button_row',
        alignment: 'left',
        buttons: [
          button({
            type: 'callback',
            data: '',
            dataBase64: 'YWJj',
            requires_password: false,
          }),
          button({ type: 'web_view', url: apiLink.first }),
          button({ type: 'user_profile', user_id: '9007199254740993' }),
        ],
      },
    ])
  );
  assert.deepEqual(message.links, [
    'mailto:Team@example.test',
    'tel:+1234567890',
    apiLink.first,
    'tg://user?id=9007199254740993',
  ]);
});

const desktopAnchor = (href) => ({
  type: 'text_link',
  href,
  text: desktopPlain(apiLink.question),
});

test('Telegram Desktop questions in list items, quotes and table cells retain their exact review destination', async () => {
  const text = desktopAnchor(apiLink.first);
  const paragraph = { type: 'paragraph', text };
  const task = {
    task_state: 'unchecked',
    content: 'blocks',
    blocks: [paragraph],
  };
  const blocks = [
    { type: 'list', kind: 'bullet', items: [task] },
    {
      type: 'list',
      kind: 'ordered',
      reversed: false,
      start: 2,
      items: [{ task_state: 'none', content: 'text', text, num: '2.' }],
    },
    {
      type: 'quote',
      content: 'text',
      pullquote: true,
      text,
      caption: { type: 'empty' },
    },
    {
      type: 'quote',
      content: 'blocks',
      pullquote: false,
      blocks: [paragraph],
      caption: { type: 'empty' },
    },
    archivedTableQuestion(apiLink.first).blocks[0],
  ];
  for (const block of blocks) {
    const message = await importTelegramDesktopRich({
      ...desktopRich(text),
      blocks: [block],
    });
    assert.equal(message.body, apiLink.question, block.type);
    assert.deepEqual(message.links, [apiLink.first], block.type);
    const [draft] = plan(message).drafts;
    assert.equal(draft.answer.requiresReview, true, block.type);
  }
});

test('Telegram Desktop table URL edits invalidate an already reviewed draft', async () => {
  const message = await importTelegramDesktopRich(
    archivedTableQuestion(apiLink.first)
  );
  const [draft] = plan(message).drafts;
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
    await importTelegramDesktopRich(archivedTableQuestion(apiLink.second))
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

test('Telegram Desktop photo covers retain caption text and the exact photo destination', async () => {
  const message = await importTelegramDesktopRich(
    archivedCoverQuestion(apiLink.first)
  );
  assert.equal(message.body, apiLink.question);
  assert.deepEqual(message.links, [apiLink.first]);
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.requiresReview, true);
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
    await importTelegramDesktopRich(archivedCoverQuestion(apiLink.second))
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

test('Telegram Desktop refuses photo covers with contradictory or unsafe metadata', async () => {
  for (const fields of [
    { url: 'http://' },
    { href: apiLink.second },
    { photo_id: Number.MAX_SAFE_INTEGER + 1 },
    { caption: { text: desktopPlain(apiLink.question), credit: null } },
  ]) {
    const record = archivedCoverQuestion(apiLink.first);
    Object.assign(record.blocks[0].block, fields);
    const message = await importTelegramDesktopRich(record);
    assert.equal(message.links, null);
    assert.equal(plan(message).drafts.length, 0);
  }
});

test('Telegram Desktop media captions and gallery credits retain review destinations', async () => {
  for (const [group, type] of [
    ['slideshow', 'video'],
    ['collage', 'audio'],
    ['collage', 'file'],
  ]) {
    const record = archivedMediaQuestion(apiLink.first);
    const gallery = record.blocks[0];
    gallery.type = group;
    const media = gallery.items[0];
    media.type = type;
    if (type !== 'video') {
      delete media.autoplay;
      delete media.loop;
      delete media.spoiler;
    }
    // Archive file names are metadata. Only authored caption and credit links
    // should contribute a destination for review.
    media.file_name = 'http://example.test/filename.mp4';
    gallery.caption.credit = {
      ...desktopAnchor(apiLink.second),
      text: desktopPlain('Source'),
    };
    const message = await importTelegramDesktopRich(record);
    assert.equal(message.body, `${apiLink.question}\nSource`, type);
    assert.deepEqual(message.links, [apiLink.first, apiLink.second], type);
  }
});

test('A Telegram Desktop media caption URL edit invalidates the reviewed draft', async () => {
  const message = await importTelegramDesktopRich(
    archivedMediaQuestion(apiLink.first)
  );
  assert.equal(message.body, apiLink.question);
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.requiresReview, true);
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
    await importTelegramDesktopRich(archivedMediaQuestion(apiLink.second))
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

test('Telegram Desktop refuses malformed or ambiguous nested media', async () => {
  for (const badFields of [
    { document_id: Number.MAX_SAFE_INTEGER + 1 },
    { autoplay: 'false' },
    { href: apiLink.second },
    { caption: { text: desktopAnchor('http://'), credit: { type: 'empty' } } },
  ]) {
    const record = archivedMediaQuestion(apiLink.first);
    Object.assign(record.blocks[0].items[0], badFields);
    const message = await importTelegramDesktopRich(record);
    assert.equal(message.links, null);
    assert.equal(plan(message).drafts.length, 0);
  }
});

test('Telegram Desktop related articles retain exact destinations and require fresh review after an edit', async () => {
  const message = await importTelegramDesktopRich(
    archivedArticleQuestion(apiLink.first)
  );
  assert.equal(message.body, apiLink.question);
  assert.deepEqual(message.links, [apiLink.first]);
  const [draft] = plan(message).drafts;
  assert.equal(draft.answer.requiresReview, true);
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
    await importTelegramDesktopRich(archivedArticleQuestion(apiLink.second))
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

test('Telegram Desktop channel and related article metadata are verified together with the text', async () => {
  const text = desktopPlain(apiLink.question);
  const channel = {
    type: 'channel',
    channel: {
      source_type: 'channel',
      id: '18',
      title: 'Send a portfolio?',
      username: 'Recruiting_Example',
      broadcast: true,
      megagroup: false,
      monoforum: false,
    },
  };
  const message = await importTelegramDesktopRich(desktopRich(text, [channel]));
  assert.equal(message.body, `${apiLink.question}\nSend a portfolio?`);
  assert.deepEqual(message.links, ['https://t.me/Recruiting_Example']);
  const unknown = archivedArticleQuestion(apiLink.first);
  unknown.blocks[0].articles[0].href = apiLink.second;
  for (const record of [
    desktopRich(text, [
      { ...channel, channel: { ...channel.channel, username: 'bad/path' } },
    ]),
    unknown,
    archivedArticleQuestion('http://'),
  ]) {
    const invalid = await importTelegramDesktopRich(record);
    assert.equal(invalid.links, null);
    assert.equal(plan(invalid).drafts.length, 0);
  }
});

test('Telegram Desktop mismatched rich variants and concealed cell destinations remain ineligible', async () => {
  const text = desktopAnchor(apiLink.first);
  for (const block of [
    {
      type: 'list',
      kind: 'bullet',
      items: [{ task_state: 'none', content: 'text', text, blocks: [] }],
    },
    {
      type: 'quote',
      content: 'blocks',
      pullquote: false,
      text,
      blocks: [],
      caption: { type: 'empty' },
    },
    {
      type: 'table',
      title: { type: 'empty' },
      bordered: false,
      striped: false,
      compact: false,
      rows: [
        {
          cells: [
            {
              text,
              header: false,
              align: 'left',
              vertical_align: 'top',
              href: apiLink.second,
            },
          ],
        },
      ],
    },
  ]) {
    const message = await importTelegramDesktopRich(desktopRich(text, [block]));
    assert.equal(message.links, null, block.type);
    assert.equal(plan(message).drafts.length, 0, block.type);
  }
});

test('Telegram Desktop partial, unsupported, conflicting and malformed rich records fail closed', async () => {
  const text = desktopPlain(apiLink.question);
  for (const [exported, extra] of [
    [{ ...desktopRich(text), part: true }],
    [desktopRich(text, [{ type: 'future', href: apiLink.first }])],
    [desktopRich({ ...text, href: apiLink.first })],
    [desktopRich({ type: 'text_link', href: 'http://', text })],
    [desktopRich(text), { text: apiLink.question }],
    [desktopRich(text), { richMessage: { className: 'RichMessage' } }],
    [desktopRich({ type: 'concat', text: Array(513).fill(text) })],
  ]) {
    const message = await importTelegramDesktopRich(exported, extra);
    assert.equal(message.links, null);
    assert.equal(plan(message).drafts.length, 0);
  }
});

test('Telegram Desktop rich export destinations reach the CLI and text and binary Lino', async () => {
  for (const archive of [
    archivedQuestion(apiLink.first),
    archivedTableQuestion(apiLink.first),
    archivedCoverQuestion(apiLink.first),
    archivedMediaQuestion(apiLink.first),
    archivedArticleQuestion(apiLink.first),
  ]) {
    await assertQuestionLinkSurfaces({
      store: await seedTelegramDesktopRichStore(archive),
      automation: apiLinkAutomation,
      target: apiLink.first,
    });
  }
});

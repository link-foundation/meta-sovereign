import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { telegramDialogLinks } from '../../js/src/sources/telegram-account.js';
import { telegramSource } from '../../js/src/sources/telegram.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from './question-api-links-fixture.mjs';

export const plain = (text) => ({ className: 'TextPlain', text });
export const paragraph = (text) => ({ className: 'PageBlockParagraph', text });
export const anchoredQuestion = (url) => ({
  className: 'TextUrl',
  url,
  text: plain(apiLink.question),
});
export const richTelegramMessage = (blocks, extra = {}) => {
  const [message] = telegramDialogLinks({ id: 7, isUser: true }, [
    {
      id: 1,
      className: 'Message',
      date: 1794700800,
      message: '',
      richMessage: { className: 'RichMessage', blocks, ...extra },
    },
  ]);
  return message;
};

export const seedTelegramRichStore = async () => {
  const store = createMemoryStore();
  await store.put(apiLinkRule);
  await store.put(
    richTelegramMessage([paragraph(anchoredQuestion(apiLink.first))])
  );
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

export const syntheticTelegramMapUrl =
  'https://www.openstreetmap.org/?mlat=0&mlon=0#map=12/0/0';

export const nativeMapQuestion = (zoom = 12) =>
  richTelegramMessage([
    paragraph(plain(apiLink.question)),
    {
      className: 'PageBlockMap',
      geo: { className: 'GeoPoint', lat: 0, long: 0 },
      zoom,
      w: 240,
      h: 120,
      caption: { className: 'PageCaption', text: plain('') },
    },
  ]);

export const seedTelegramMapStore = async () => {
  const store = createMemoryStore();
  await store.put(apiLinkRule);
  await store.put(nativeMapQuestion());
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

export const desktopPlain = (text) => ({ type: 'plain', text });
export const desktopRich = (text, blocks = []) => ({
  rtl: false,
  part: false,
  blocks: [{ type: 'paragraph', text }, ...blocks],
});
export const importTelegramDesktopRich = async (rich_message, extra = {}) => {
  const [message] = await telegramSource.parseArchive({
    id: '7',
    type: 'personal_chat',
    messages: [
      {
        type: 'message',
        from_id: 'user8',
        id: 8,
        date: '2026-11-15T00:00:00Z',
        rich_message,
        ...extra,
      },
    ],
  });
  return message;
};

const questionLink = (href) => ({
  type: 'text_link',
  href,
  text: desktopPlain(apiLink.question),
});

export const archivedQuestion = (href) => desktopRich(questionLink(href));

export const richInlineQuestion = 'Have you used #Python?';
const richInlineParts = ['Have you used ', '#Python', '?'];
export const nativeInlineQuestion = () => {
  const [beginning, tag, end] = richInlineParts.map(plain);
  return richTelegramMessage([
    paragraph({
      className: 'TextConcat',
      texts: [beginning, { className: 'TextHashtag', text: tag }, end],
    }),
  ]);
};
export const archivedInlineQuestion = () => {
  const [beginning, tag, end] = richInlineParts.map(desktopPlain);
  return desktopRich({
    type: 'concat',
    text: [beginning, { type: 'hashtag', text: tag }, end],
  });
};
export const seedTelegramInlineStore = async () => {
  const store = createMemoryStore();
  await store.put({ ...apiLinkRule, question: richInlineQuestion });
  await store.put(nativeInlineQuestion());
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

export const archivedTableQuestion = (href) => {
  const { blocks, ...record } = archivedQuestion(href);
  return {
    ...record,
    blocks: [
      {
        type: 'table',
        title: { type: 'empty' },
        bordered: true,
        striped: false,
        compact: false,
        rows: [
          {
            cells: [
              {
                text: blocks[0].text,
                header: false,
                align: 'left',
                vertical_align: 'top',
              },
            ],
          },
        ],
      },
    ],
  };
};

export const archivedCoverQuestion = (url) => ({
  rtl: false,
  part: false,
  blocks: [
    {
      type: 'cover',
      block: {
        type: 'photo',
        photo_id: '9007199254740993',
        photo_skip_reason: 'unavailable',
        spoiler: false,
        url,
        caption: {
          text: desktopPlain(apiLink.question),
          credit: { type: 'empty' },
        },
      },
    },
  ],
});

export const archivedMediaQuestion = (href) => ({
  rtl: false,
  part: false,
  blocks: [
    {
      type: 'slideshow',
      items: [
        {
          type: 'video',
          document_id: '9007199254740993',
          file_skip_reason: 'file_size',
          autoplay: false,
          loop: false,
          spoiler: false,
          caption: {
            text: questionLink(href),
            credit: { type: 'empty' },
          },
        },
      ],
      caption: { text: { type: 'empty' }, credit: { type: 'empty' } },
    },
  ],
});

export const archivedArticleQuestion = (url) => ({
  rtl: false,
  part: false,
  blocks: [
    {
      type: 'related_articles',
      title: { type: 'empty' },
      articles: [{ url, webpage_id: '19', title: apiLink.question }],
    },
  ],
});

export const archivedMapQuestion = (type = 'map') => ({
  rtl: false,
  part: false,
  blocks: [
    {
      type,
      geo: {
        source_type: type === 'map' ? 'geo_point' : 'input_geo_point',
        latitude: 0,
        longitude: 0,
      },
      zoom: 12,
      width: 240,
      height: 120,
      caption: {
        text: desktopPlain(apiLink.question),
        credit: { type: 'empty' },
      },
    },
  ],
});

export const seedTelegramDesktopRichStore = async (
  rich = archivedQuestion(apiLink.first)
) => {
  const store = createMemoryStore();
  await store.put(apiLinkRule);
  await store.put(await importTelegramDesktopRich(rich));
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

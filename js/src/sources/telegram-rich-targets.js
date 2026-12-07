import { contactMessageTarget } from '../message-link-targets.js';
import { telegramUrlTarget } from './telegram-button-targets.js';
import {
  richPlainText,
  RICH_DATE_FLAGS,
  telegramMapCoordinates,
  telegramMapHref,
} from './telegram-instant-view-shape.js';

const invalid = () => {
  throw Object.assign(
    new Error('Telegram rich message destinations are unverified.'),
    {
      code: 'question-links-invalid',
    }
  );
};

const requiredUrls = new Set([
  'InlineButtonTypeUrl',
  'InlineButtonTypeUrlAuth',
  'InputInlineButtonTypeUrlAuth',
  'InlineButtonTypeWebView',
  'PageBlockEmbedPost',
  'PageRelatedArticle',
]);
const optionalUrls = new Set(['PageBlockPhoto', 'PageBlockEmbed']);
const usernameTarget = (value) => {
  const username =
    typeof value === 'string' && /^@?([a-z\d_]{3,64})$/iu.exec(value)?.[1];
  return username ? `https://t.me/${username}` : invalid();
};
const autoTypes = new Set([
  'TextAutoUrl',
  'TextAutoEmail',
  'TextAutoPhone',
  'TextMention',
]);

const automaticTarget = (node) => {
  const words = richPlainText({
    blocks: [{ className: 'PageBlockParagraph', text: node.text }],
  });
  switch (node.className) {
    case 'TextAutoUrl':
      return telegramUrlTarget(
        /^[a-z][a-z\d+.-]*:/iu.test(words) ? words : `https://${words}`
      );
    case 'TextAutoEmail':
      return contactMessageTarget('mailto', words);
    case 'TextAutoPhone':
      return contactMessageTarget('tel', words);
    case 'TextMention':
      return usernameTarget(words);
  }
};

// TextUrl also represents jumps within the same rich message.
const textUrl = ({ url }) =>
  typeof url === 'string' &&
  /^#[^\s\\]{1,128}$/u.test(url) &&
  ![...url].some((character) => character < ' ' || character === '\x7F')
    ? url
    : telegramUrlTarget(url);

const userTarget = ({ userId }) =>
  (typeof userId === 'string' || Number.isSafeInteger(userId)) &&
  /^[1-9]\d{0,19}$/u.test(userId)
    ? `tg://user?id=${userId}`
    : invalid();

const richTargets = new Map([
  ['TextUrl', textUrl],
  ['TextEmail', ({ email }) => contactMessageTarget('mailto', email)],
  ['TextPhone', ({ phone }) => contactMessageTarget('tel', phone)],
  ['TextMentionName', userTarget],
  ['InlineButtonTypeUserProfile', userTarget],
  [
    'PageBlockChannel',
    ({ channel }) =>
      channel?.username ? usernameTarget(channel.username) : undefined,
  ],
]);
const unsupportedTypes = new Set(['TextDiff', 'PageBlockUnsupported']);

// The viewer's localized date can replace the authored fallback.
const hasUnsupportedDisplay = (node) =>
  node.html !== undefined ||
  unsupportedTypes.has(node.className) ||
  (node.className === 'TextDate' && RICH_DATE_FLAGS.some((flag) => node[flag]));

const richTarget = (node) => {
  const { className, url } = node;
  if (hasUnsupportedDisplay(node)) {
    invalid();
  }
  const target = richTargets.get(className);
  if (target) {
    return target(node);
  }
  if (
    requiredUrls.has(className) ||
    (optionalUrls.has(className) && url !== undefined)
  ) {
    return telegramUrlTarget(url);
  }
  if (autoTypes.has(className)) {
    return automaticTarget(node);
  }
  if (
    ['url', 'href', 'email', 'phone'].some((key) => node[key] !== undefined)
  ) {
    invalid();
  }
  if (className === 'PageBlockMap' || className === 'InputPageBlockMap') {
    const geoType = className === 'PageBlockMap' ? 'GeoPoint' : 'InputGeoPoint';
    const coordinates = telegramMapCoordinates(node);
    return node.geo?.className === geoType && coordinates
      ? telegramMapHref(coordinates)
      : invalid();
  }
};

const boundedRichNodes = (blocks) => {
  const pending = [{ node: blocks, depth: 0 }];
  const nodes = [];
  let count = 0;
  while (pending.length) {
    const { node, depth } = pending.pop();
    if (depth > 24 || ++count > 2048) {
      invalid();
    }
    if (Array.isArray(node) && node.length > 2048) {
      invalid();
    }
    if (!Array.isArray(node)) {
      nodes.push(node);
    }
    const children = Object.values(node).filter(
      (value) => value && typeof value === 'object'
    );
    if (pending.length + children.length + count > 2048) {
      invalid();
    }
    for (const child of children.reverse()) {
      pending.push({ node: child, depth: depth + 1 });
    }
  }
  return nodes;
};

/** Match the displayed native rich text, but retain literal raw destinations. */
export const telegramRichTargets = (rich, body) => {
  if (
    rich?.className !== 'RichMessage' ||
    rich.part ||
    !Array.isArray(rich.blocks) ||
    !rich.blocks.length
  ) {
    invalid();
  }
  const nodes = boundedRichNodes(rich.blocks);
  let text;
  let links;
  try {
    text = richPlainText(rich, 4001);
    links = nodes.map(richTarget).filter((link) => link !== undefined);
  } catch {
    invalid();
  }
  if (!text || text.length > 4000 || text !== body) {
    invalid();
  }
  return links;
};

import {
  contactMessageTarget,
  httpMessageTarget,
  messageLinkProperties,
} from '../message-link-targets.js';
import { metaMessageTargets } from './meta-message-links.js';
import { telegramButtonTargets } from './telegram-button-targets.js';
import { telegramContactTargets } from './telegram-contact-targets.js';
import { telegramDesktopRich } from './telegram-desktop-rich.js';
import { telegramRichTargets } from './telegram-rich-targets.js';
import { vkMessageTargets } from './vk-message-links.js';
import { whatsappMessageTargets } from './whatsapp-message-fields.js';
import { xMessageTargets } from './x-message-links.js';

const invalid = () => {
  throw Object.assign(new Error('Message link metadata is unverified.'), {
    code: 'question-links-invalid',
  });
};
const bounded = (entries) => {
  if (!Array.isArray(entries) || entries.length > 128) {
    invalid();
  }
  return entries;
};
const target = (value) => {
  messageLinkProperties([value]);
  try {
    // Validate without normalizing away case, query bytes or fragments.
    new URL(value);
  } catch {
    invalid();
  }
  return value;
};
const splitSurrogate = (text, at) =>
  at > 0 &&
  at < text.length &&
  /[\uD800-\uDBFF]/u.test(text[at - 1]) &&
  /[\uDC00-\uDFFF]/u.test(text[at]);

const entityRange = ({ offset, length }, body) => {
  const end = offset + length;
  if (
    !Number.isSafeInteger(offset) ||
    !Number.isSafeInteger(length) ||
    offset < 0 ||
    length < 1 ||
    end > body.length ||
    splitSurrogate(body, offset) ||
    splitSurrogate(body, end)
  ) {
    invalid();
  }
  return { offset, end };
};

const telegramContactSchemes = new Map([
  ['email', 'mailto'],
  ['MessageEntityEmail', 'mailto'],
  ['phone', 'tel'],
  ['phone_number', 'tel'],
  ['MessageEntityPhone', 'tel'],
]);

const telegramEntityKinds = new Map([
  ...telegramContactSchemes,
  ['text_link', 'hidden'],
  ['MessageEntityTextUrl', 'hidden'],
  ['url', 'visible'],
  ['MessageEntityUrl', 'visible'],
]);

const telegramSegmentKinds = new Map([
  ...telegramContactSchemes,
  ['text_link', 'hidden'],
  ['link', 'visible'],
]);

const telegramDestination = (kind, text, url) => {
  if (kind === 'hidden') {
    return target(url);
  }
  if (kind === 'visible') {
    return text;
  }
  return contactMessageTarget(kind, text);
};

const entityLinks = (entities, text, body) => {
  if (typeof body !== 'string' || body.length > 6000 || text !== body) {
    invalid();
  }
  const links = [];
  for (const entity of bounded(entities)) {
    if (!entity || typeof entity !== 'object') {
      invalid();
    }
    const kind = telegramEntityKinds.get(entity.type ?? entity.className);
    if (entity.url !== undefined && kind !== 'hidden' && kind !== 'visible') {
      invalid();
    }
    if (!kind) {
      continue;
    }
    const { offset, end } = entityRange(entity, body);
    const part = body.slice(offset, end);
    links.push({
      offset,
      end,
      url: telegramDestination(kind, part, entity.url),
    });
  }
  links.sort((a, b) => a.offset - b.offset);
  if (links.some((link, i) => i > 0 && link.offset < links[i - 1].end)) {
    invalid();
  }
  return links.map((link) => link.url);
};

const segmentLinks = (segments, body) => {
  if (typeof body !== 'string' || body.length > 6000) {
    invalid();
  }
  let text = '';
  const links = [];
  for (const segment of bounded(segments)) {
    const part = typeof segment === 'string' ? segment : segment?.text;
    if (typeof part !== 'string' || text.length + part.length > 6000) {
      invalid();
    }
    text += part;
    const kind = telegramSegmentKinds.get(segment?.type);
    if (segment?.href !== undefined && kind !== 'hidden') {
      invalid();
    }
    if (kind) {
      links.push(telegramDestination(kind, part, segment.href));
    }
  }
  if (text !== body) {
    invalid();
  }
  return links;
};

const archiveLinks = (raw, body) => {
  const segments = Array.isArray(raw.text) ? raw.text : raw.text_entities;
  if (segments === undefined) {
    return undefined;
  }
  const links = segmentLinks(segments, body);
  if (
    Array.isArray(raw.text) &&
    raw.text_entities !== undefined &&
    JSON.stringify(segmentLinks(raw.text_entities, body)) !==
      JSON.stringify(links)
  ) {
    invalid();
  }
  return links;
};

const telegramTextLinks = (raw, text, body) => {
  const entities =
    raw.message !== undefined || raw.text !== undefined
      ? raw.entities
      : raw.caption_entities;
  const links =
    entities === undefined
      ? archiveLinks(raw, body)
      : entityLinks(entities, text, body);
  const contacts = telegramContactTargets(raw);
  return contacts ? [...new Set([...(links ?? []), ...contacts])] : links;
};

const telegramDesktopLinks = (raw, body, buttons) => {
  if (
    [
      'message',
      'text',
      'caption',
      'entities',
      'text_entities',
      'caption_entities',
      'richMessage',
    ].some((key) => raw[key] !== undefined)
  ) {
    invalid();
  }
  return [
    ...telegramRichTargets(telegramDesktopRich(raw.rich_message), body),
    ...(telegramContactTargets(raw) ?? []),
    ...(buttons ?? []),
  ];
};

const telegramRawText = ({ message, text, caption }) =>
  message ?? text ?? caption;

/** Telegram API offsets are UTF-16. Desktop exports use structured text. */
const telegramLinks = (raw, body) => {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const text = telegramRawText(raw);
  const buttons = telegramButtonTargets(raw);
  if (raw.rich_message !== undefined) {
    return telegramDesktopLinks(raw, body, buttons);
  }
  const links = telegramTextLinks(raw, text, body);
  if (raw.richMessage !== undefined) {
    if (text && text !== body) {
      invalid();
    }
    return [
      ...(links ?? []),
      ...telegramRichTargets(raw.richMessage, body),
      ...(buttons ?? []),
    ];
  }
  if (!buttons?.length) {
    return links;
  }
  if (typeof text === 'string' && text !== body) {
    invalid();
  }
  return [...(links ?? []), ...buttons];
};

const emailNodeTarget = (node) => {
  if (node.linkUnverified || (node.href !== undefined && node.t !== 'a')) {
    invalid();
  }
  return node.t === 'a' && node.href !== null && node.href !== undefined
    ? target(node.href)
    : undefined;
};

/** Existing sanitized mail trees retain destinations independently of plain text. */
const emailLinks = (tree) => {
  if (tree === undefined || tree === null) {
    return undefined;
  }
  const pending = [{ node: { c: tree }, depth: -1 }];
  const links = [];
  let count = 0;
  while (pending.length) {
    const { node, depth } = pending.pop();
    if (!node || typeof node !== 'object' || depth > 40 || ++count > 6001) {
      invalid();
    }
    const href = emailNodeTarget(node);
    if (href !== undefined) {
      links.push(href);
    }
    if (node.c !== undefined) {
      if (!Array.isArray(node.c) || pending.length + node.c.length > 6000) {
        invalid();
      }
      for (let i = node.c.length - 1; i >= 0; i--) {
        pending.push({ node: node.c[i], depth: depth + 1 });
      }
    }
  }
  return links;
};

const hhAssessmentTarget = (action) => {
  const url = target(action?.alternate_url);
  const { protocol, username, password } = new URL(url);
  if (
    !/^https?:\/\/[^\s]+$/iu.test(url) ||
    !['https:', 'http:'].includes(protocol) ||
    username ||
    password
  ) {
    invalid();
  }
  return url;
};

/** Negotiation APIs put test and questionnaire actions outside the message text. */
const hhAssessmentLinks = (raw, body) => {
  if (raw?.assessments === undefined) {
    return undefined;
  }
  const assessments = bounded(raw.assessments);
  if (assessments.length && (raw.text ?? raw.message) !== body) {
    invalid();
  }
  const links = [];
  for (const assessment of assessments) {
    const actions = bounded(assessment?.actions);
    if (!actions.length || links.length + actions.length > 20) {
      invalid();
    }
    links.push(...actions.map(hhAssessmentTarget));
  }
  return links;
};

const linkedinLinks = ({ attachments, raw }) => {
  if (raw?.content?.article !== undefined) {
    return [httpMessageTarget(raw.content.article?.source)];
  }
  if (attachments === undefined) {
    return undefined;
  }
  return bounded(attachments).map((attachment) => {
    if (attachment?.kind !== 'file') {
      invalid();
    }
    return httpMessageTarget(attachment.url);
  });
};

const sourceLinks = (message) => {
  if (message.source === 'telegram') {
    return telegramLinks(message.raw, message.body);
  }
  if (message.source === 'vk') {
    return vkMessageTargets(message)?.map(target);
  }
  if (message.source === 'facebook' || message.source === 'instagram') {
    return metaMessageTargets(message);
  }
  if (message.source === 'whatsapp') {
    return whatsappMessageTargets(message);
  }
  if (message.source === 'hh') {
    return hhAssessmentLinks(message.raw, message.body);
  }
  if (message.source === 'x') {
    return xMessageTargets(message.raw);
  }
  if (message.source === 'linkedin') {
    return linkedinLinks(message);
  }
  return message.source === 'email' ? emailLinks(message.bodyTree) : undefined;
};

// Earlier contact-card imports kept only the website and referral targets.
const legacyWhatsappLinks = (message, stored, observed) =>
  message.source === 'whatsapp' &&
  message.raw?.type === 'contacts' &&
  JSON.stringify(stored.links ?? []) ===
    JSON.stringify(
      observed.links?.filter((link) => /^https?:\/\//iu.test(link))
    );

/** Preserve malformed metadata as a refusal, without retaining a large raw record. */
export const sourceMessageLinkProperties = (message) => {
  try {
    const stored = messageLinkProperties(message.links);
    const links = sourceLinks(message);
    if (links === undefined) {
      return stored;
    }
    const observed = messageLinkProperties(links);
    if (
      message.links !== undefined &&
      JSON.stringify(stored) !== JSON.stringify(observed) &&
      !legacyWhatsappLinks(message, stored, observed)
    ) {
      invalid();
    }
    return observed;
  } catch (error) {
    if (error.code !== 'question-links-invalid') {
      throw error;
    }
    return { links: null };
  }
};

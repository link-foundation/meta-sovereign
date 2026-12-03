import { textReviewTargets } from './message-links.js';

const invalidTarget = () => {
  throw Object.assign(new Error('Message link metadata is unverified.'), {
    code: 'question-links-invalid',
  });
};

/** Optional bounded metadata; absent and empty targets share the legacy shape. */
export const messageLinkProperties = (links) => {
  if (links === undefined) {
    return {};
  }
  if (
    !Array.isArray(links) ||
    links.length > 20 ||
    !links.every(
      (link) =>
        typeof link === 'string' && Boolean(link.trim()) && link.length <= 2000
    ) ||
    links.reduce((size, link) => size + link.length, 0) > 6000
  ) {
    throw Object.assign(
      new Error('Message link targets must be bounded text.'),
      {
        code: 'question-links-invalid',
      }
    );
  }
  return links.length ? { links: [...links] } : {};
};

/** Validate a literal HTTP destination without rewriting its signed bytes. */
export const httpMessageTarget = (value) => {
  if (
    typeof value !== 'string' ||
    value.length > 2000 ||
    !/^https?:\/\/[^/?#@\s\\]+(?:[/?#][^\s\\]*)?$/iu.test(value) ||
    [...value].some((character) => character < ' ' || character === '\x7F')
  ) {
    invalidTarget();
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    invalidTarget();
  }
  if (parsed.username || parsed.password) {
    invalidTarget();
  }
  return value;
};

/** Adapt an explicit address or phone number to a literal review destination. */
export const contactMessageTarget = (scheme, text) => {
  if (typeof text !== 'string' || text.length + scheme.length + 1 > 2000) {
    invalidTarget();
  }
  if (scheme === 'mailto') {
    if (
      !/^[^@\s:/]+@[^@\s:/]+$/u.test(text) ||
      textReviewTargets(text)[0] !== text
    ) {
      invalidTarget();
    }
    return `mailto:${text}`;
  }
  const number = text.replace(/[ ().-]/gu, '');
  if (
    scheme !== 'tel' ||
    !/^\+?[\d(][\d ().-]{1,30}[\d)]$/u.test(text) ||
    !/^\+?\d{3,15}$/u.test(number)
  ) {
    invalidTarget();
  }
  return `tel:${number}`;
};

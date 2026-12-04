// Shared text-only link recognition. No target is fetched or opened.
const LINK =
  /(?<![\p{L}\p{M}\p{N}_@.\-/])(?:[a-z][a-z\d+.-]{0,31}:\/\/[^\s<>"']+|(?:mailto|tel):[^\s<>"']+|(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+[\p{L}]{2,24}(?::\d{1,5})?(?:[/?#][^\s<>"']*)?)/giu;
const REVIEW_HOST =
  /(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:xn--[a-z\d-]{1,59}|[\p{L}]{2,63})(?![\p{L}\p{M}\p{N}_@-])/u;
const REVIEW_ADDRESS_HOST =
  /(?:\[(?=[a-f\d:.]{0,44}:)[a-f\d:.]{2,45}\]|(?:\d{1,3}\.){3}\d{1,3})(?![\p{L}\p{M}\p{N}_@-]|\.\d)/u;
const MAILBOX_START =
  /(?<![\p{L}\p{M}\p{N}_@.+%/!-])[\p{L}\p{M}\p{N}._%+!-]{1,64}@/u;
const RELATIVE_START = /(?<![\p{L}\p{M}\p{N}_@./:-])\/\//u;
const RELATIVE_END = /(?::\d{1,5})?(?:[/?#][^\s<>"']*)?/u;
const REVIEW_LINK = new RegExp(
  `${MAILBOX_START.source}${REVIEW_HOST.source}|${RELATIVE_START.source}(?:${REVIEW_HOST.source}|${REVIEW_ADDRESS_HOST.source})${RELATIVE_END.source}|${LINK.source}`,
  'giu'
);
const FILE_ENDINGS = new Set([
  'txt',
  'md',
  'js',
  'mjs',
  'json',
  'py',
  'png',
  'jpg',
  'jpeg',
  'gif',
  'pdf',
  'zip',
  'exe',
  'doc',
  'docx',
  'csv',
  'log',
  'css',
  'rs',
  'ts',
  'sh',
]);
const SCHEME = /^[a-z][a-z\d+.-]*:/iu;
const TRAILING = /[.,;:!?)\]}»”’]+$/u;

/** Preserve target spelling, order and repetitions; URL paths can be case sensitive. */
export const textLinks = (text, { includeFileNames = false } = {}) => {
  const links = [];
  for (const match of String(text ?? '').matchAll(LINK)) {
    const link = match[0];
    const host = link.split(/[/?#:]/u)[0];
    if (
      includeFileNames ||
      SCHEME.test(link) ||
      !FILE_ENDINGS.has(host.split('.').at(-1).toLowerCase())
    ) {
      links.push(link);
    }
  }
  return links;
};

/** Review also accounts for addresses and links that inherit the page's scheme. */
export const textReviewTargets = (text) =>
  Array.from(String(text ?? '').matchAll(REVIEW_LINK), (match) => match[0]);

/** The first HTTP/bare-domain preview candidate, retaining the composer contract. */
export const linkOf = (text) =>
  textLinks(text)
    .find((link) => !SCHEME.test(link) || /^https?:/iu.test(link))
    ?.replace(TRAILING, '') ?? null;

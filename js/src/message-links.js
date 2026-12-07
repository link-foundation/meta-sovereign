// Shared text-only link recognition. No target is fetched or opened.
const LINK =
  /(?<![\p{L}\p{M}\p{N}_@.\-/])(?:[a-z][a-z\d+.-]{0,31}:\/\/[^\s<>"']+|(?:mailto|tel):[^\s<>"']+|(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+[\p{L}]{2,24}(?::\d{1,5})?(?:[/?#][^\s<>"']*)?)/giu;
const REVIEW_HOST =
  /(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:xn--[a-z\d-]{1,59}|[\p{L}]{2,63})(?![\p{L}\p{M}\p{N}_@-])/u;
const BRACKETED_ADDRESS = /\[(?=[a-f\d:.]{0,44}:)[a-f\d:.]{2,45}\]/u;
const DOTTED_ADDRESS = /(?:\d{1,3}\.){3}\d{1,3}/u;
const IPV4_OCTET = /(?:25[0-5]|2[0-4]\d|1\d{2}|[1-9]?\d)/u;
const REVIEW_START = /(?<![\p{L}\p{M}\p{N}_@./:-])/u;
const ADDRESS_END = /(?![\p{L}\p{M}\p{N}_@-]|\.\d)/u;
const MAILBOX_START =
  /(?<![\p{L}\p{M}\p{N}_@.+%/!-])[\p{L}\p{M}\p{N}._%+!-]{1,64}@/u;
const REVIEW_ACTION = /(?:sms|smsto|mms|mmsto|sip|sips|https?|ftp):[^\s<>"']+/u;
const REVIEW_SUFFIX = /(?::\d{1,5})?(?:[/?#][^\s<>"']*)?/u;
// A displayed international number has an explicit plus and may group digits.
const REVIEW_PHONE =
  /(?<![\p{L}\p{M}\p{N}_@./:+-])\+[1-9](?:[ ().\u00a0\u202f-]{0,2}\d){7,14}(?![\p{L}\p{M}\p{N}_]|[ ().\u00a0\u202f-]{0,2}\d)/u;
const relativeAddress = `(?:${BRACKETED_ADDRESS.source}|${DOTTED_ADDRESS.source})${ADDRESS_END.source}`;
const bareIPv4 = `(?:${IPV4_OCTET.source}\\.){3}${IPV4_OCTET.source}`;
const REVIEW_LINK = new RegExp(
  [
    `${MAILBOX_START.source}${REVIEW_HOST.source}`,
    `${REVIEW_START.source}//(?:${REVIEW_HOST.source}|${relativeAddress})${REVIEW_SUFFIX.source}`,
    `${REVIEW_START.source}${REVIEW_ACTION.source}`,
    LINK.source,
    `${REVIEW_START.source}(?:${BRACKETED_ADDRESS.source}|${bareIPv4})${ADDRESS_END.source}${REVIEW_SUFFIX.source}`,
    REVIEW_PHONE.source,
  ].join('|'),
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

/** Review includes bare addresses, inherited schemes and message or call targets. */
export const textReviewTargets = (text) =>
  Array.from(String(text ?? '').matchAll(REVIEW_LINK), (match) => match[0]);

/** The first HTTP/bare-domain preview candidate, retaining the composer contract. */
export const linkOf = (text) =>
  textLinks(text)
    .find((link) => !SCHEME.test(link) || /^https?:/iu.test(link))
    ?.replace(TRAILING, '') ?? null;

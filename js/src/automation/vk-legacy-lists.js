/** Read compatibility only; populated invalid shapes reach strict validation. */
export const emptyLegacyList = (value) =>
  value &&
  typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value)) &&
  Object.keys(value).length === 0;

const item = (value) =>
  typeof value === 'string' ||
  (typeof value === 'number' && Number.isFinite(value));

export const legacyTextList = (value, separator) => {
  if (value === undefined || value === null || emptyLegacyList(value)) {
    return '';
  }
  if (Array.isArray(value)) {
    return value.length <= 10000 && value.every(item)
      ? value.join(separator)
      : value;
  }
  return item(value) ? String(value) : value;
};

const vkNumericLink =
  /^(?:https?:\/\/)?(?:m\.|www\.)?(?:vk\.com|vk\.ru|vkontakte\.ru)\/([^/?#]+)\/?(?:[?#].*)?$/iu;
const userReference = /^(?:id)?(\d+)$/iu;
const communityReference = /^(?:-|club|public|event)?(\d+)$/iu;

const numericId = (token, pattern) => {
  const body = (vkNumericLink.exec(token)?.[1] ?? token).replace(/^@/u, '');
  const id = Number(pattern.exec(body)?.[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/** Resolve only numeric references whose expected recipient kind is known. */
export const legacyVkIds = (value, { community = false, limit, maxLength }) => {
  if (value === undefined || value === null || emptyLegacyList(value)) {
    return [];
  }
  const values = Array.isArray(value) ? value : [value];
  if (values.length > limit || !values.every(item)) {
    return null;
  }
  const length = values.reduce(
    (total, entry) => total + String(entry).length + 1,
    -1
  );
  if (length > maxLength) {
    return null;
  }
  const tokens = values
    .join(' ')
    .split(/[\s,;]+/u)
    .filter(Boolean);
  if (tokens.length > limit) {
    return null;
  }
  const pattern = community ? communityReference : userReference;
  const ids = tokens.map((token) => numericId(token, pattern));
  return ids.includes(null) ? null : ids;
};

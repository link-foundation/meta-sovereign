// Meta's maximum event size is 3 MB. A saved event may add JSON whitespace.
export const WHATSAPP_CLOUD_ARCHIVE_BYTES = 4 * 1024 * 1024;
export const isWhatsAppCloudFile = (name) => /\.json$/i.test(name);

const invalidArchive = () =>
  new Error('Expected a WhatsApp Business Cloud webhook JSON file.');

export const checkWhatsAppCloudArchiveSize = (size) => {
  if (size > WHATSAPP_CLOUD_ARCHIVE_BYTES) {
    throw new Error('The WhatsApp Cloud webhook file exceeds 4 MiB.');
  }
};

const record = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const identifier = (value) =>
  typeof value === 'string' && /^[^\s\p{Cc}]{1,512}$/u.test(value);

export const whatsAppSender = (message) =>
  [message.from, message.from_user_id, message.from_parent_user_id].find(
    identifier
  );

const validMessage = (message) =>
  record(message) &&
  identifier(message.id) &&
  whatsAppSender(message) &&
  identifier(message.type) &&
  typeof message.timestamp === 'string' &&
  /^\d{1,12}$/.test(message.timestamp);

const validMessageChange = (value) =>
  record(value) &&
  (value.messaging_product === undefined ||
    value.messaging_product === 'whatsapp') &&
  (value.messages === undefined ||
    (Array.isArray(value.messages) && value.messages.every(validMessage))) &&
  (value.statuses === undefined || Array.isArray(value.statuses)) &&
  (value.contacts === undefined ||
    (Array.isArray(value.contacts) && value.contacts.every(record)));

const validEntry = (entry) =>
  record(entry) &&
  Array.isArray(entry.changes) &&
  entry.changes.length > 0 &&
  entry.changes.every(
    (change) =>
      record(change) &&
      identifier(change.field) &&
      record(change.value) &&
      (change.field !== 'messages' || validMessageChange(change.value))
  );

// Leave space for the surrounding Link and wire envelope (64 levels total).
const fitsWire = (value, levels) =>
  value === null ||
  typeof value !== 'object' ||
  (levels > 0 &&
    Object.values(value).every((item) => fitsWire(item, levels - 1)));

export const validateWhatsAppCloudArchive = (payload) => {
  if (
    payload?.object !== 'whatsapp_business_account' ||
    !Array.isArray(payload.entry) ||
    !payload.entry.length ||
    !fitsWire(payload, 48) ||
    !payload.entry.every(validEntry)
  ) {
    throw invalidArchive();
  }
  return payload;
};

export const readWhatsAppCloudArchive = (text) => {
  if (typeof text !== 'string') {
    throw invalidArchive();
  }
  checkWhatsAppCloudArchiveSize(text.length);
  checkWhatsAppCloudArchiveSize(new TextEncoder().encode(text).byteLength);
  let payload;
  try {
    payload = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw invalidArchive();
  }
  if (
    record(payload) &&
    payload.object === undefined &&
    typeof payload.text === 'string'
  ) {
    return { textArchive: payload };
  }
  return { payload: validateWhatsAppCloudArchive(payload) };
};

import { buildMessageLink } from './link.js';
import { unknownPublication } from './publication-receipt.js';
import { toE164 } from './whatsapp-ids.js';

const nativeMessageId = (id) =>
  typeof id === 'string' && /^wamid\.[A-Za-z0-9+/_=-]{1,496}$/.test(id);
const phone = (number) =>
  typeof number === 'string' || Number.isSafeInteger(number)
    ? (toE164(number)?.slice(1) ?? null)
    : null;
const userId = (value) =>
  typeof value === 'string' && /^[A-Z]{2}\.[A-Za-z0-9_-]{1,125}$/.test(value);
const normalTarget = (value) => (userId(value) ? value : phone(value));

const matchedContact = (response, target) => {
  if (!Array.isArray(response.contacts) || response.contacts.length !== 1) {
    return null;
  }
  const [contact] = response.contacts;
  const normalized = normalTarget(target);
  if (!normalized || normalTarget(contact?.input) !== normalized) {
    return null;
  }
  if (userId(normalized)) {
    return contact.user_id === normalized ? { user: normalized } : null;
  }
  const number = phone(contact.wa_id);
  return number ? { number } : null;
};

export const whatsAppSendReceipt = (
  result,
  { to, chat, phoneId, text, sticker, callback }
) => {
  const messageId = result?.messages?.[0]?.id;
  const recipient = result && matchedContact(result, to);
  if (
    result?.messaging_product !== 'whatsapp' ||
    !Array.isArray(result.messages) ||
    result.messages.length !== 1 ||
    !nativeMessageId(messageId) ||
    !recipient
  ) {
    throw unknownPublication('WhatsApp', 'message');
  }
  return {
    ...result,
    messageId,
    link: {
      ...buildMessageLink({
        source: 'whatsapp',
        externalId: messageId,
        chat: String(chat ?? to),
        sender: 'me',
        body: text,
        sticker,
        timestamp: new Date().toISOString(),
        outgoing: true,
        delivery: 'accepted',
      }),
      whatsappCloud: { phoneId: String(phoneId), recipient, callback },
    },
  };
};

export const newWhatsAppCallbackData = () =>
  `ms-wa:${Date.now()}:${globalThis.crypto.randomUUID()}`;

const RECENT_REQUEST_MS = 60_000;
export const recentWhatsAppCallback = (value) => {
  if (typeof value !== 'string') {
    return false;
  }
  const match = /^ms-wa:(\d{13}):[0-9a-f-]{36}$/.exec(value);
  const age = Date.now() - Number(match?.[1]);
  return age >= 0 && age < RECENT_REQUEST_MS;
};

const RANK = { accepted: 0, sent: 1, delivered: 2, read: 3 };
const recognized = (state) => state === 'failed' || Object.hasOwn(RANK, state);

export function* whatsAppCloudStatuses(payload) {
  for (const { changes } of payload.entry) {
    for (const { field, value } of changes) {
      if (field !== 'messages') {
        continue;
      }
      for (const status of value.statuses ?? []) {
        if (
          nativeMessageId(status?.id) &&
          status.status !== 'accepted' &&
          recognized(status.status) &&
          typeof status.timestamp === 'string' &&
          /^\d{1,12}$/.test(status.timestamp)
        ) {
          yield {
            id: `msg:whatsapp:${status.id}`,
            phoneId: value.metadata.phone_number_id,
            number: phone(status.recipient_id),
            user: status.recipient_user_id,
            callback: status.biz_opaque_callback_data,
            state: status.status,
            at: Number(status.timestamp),
          };
        }
      }
    }
  }
}

const matchesRecipient = (status, { recipient, callback }) =>
  (status.callback === undefined || status.callback === callback) &&
  (recipient?.number
    ? status.number === recipient.number
    : Boolean(recipient?.user && status.user === recipient.user));

const advances = (before, status) => {
  const from = before.delivery;
  if (from === 'failed') {
    return RANK[status.state] >= RANK.delivered;
  }
  if (status.state === 'failed') {
    return (
      RANK[from] <= RANK.sent && status.at >= (before.whatsappCloud.at ?? 0)
    );
  }
  return RANK[status.state] > RANK[from];
};

export const applyWhatsAppCloudStatus = (before, status) => {
  if (
    before?.source !== 'whatsapp' ||
    before.outgoing !== true ||
    before.via !== 'api' ||
    before.deleted ||
    before.whatsappCloud?.phoneId !== status.phoneId ||
    !matchesRecipient(status, before.whatsappCloud) ||
    !advances(before, status)
  ) {
    return null;
  }
  return {
    ...before,
    delivery: status.state,
    whatsappCloud: { ...before.whatsappCloud, at: status.at },
  };
};

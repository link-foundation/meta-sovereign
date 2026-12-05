import { contactMessageTarget } from '../message-link-targets.js';
import {
  MAX_MESSAGE_VCARD_BYTES,
  vcardMessageTargets,
} from './vcard-message-targets.js';

const invalid = () =>
  Object.assign(new Error('Telegram contact destinations are unverified.'), {
    code: 'question-links-invalid',
  });
const desktopCardPath = /^(?:[\w-]+\/)*contacts\/contact_\d+\.vcard$/u;
const validCardSize = (size) =>
  Number.isSafeInteger(size) && size > 0 && size <= MAX_MESSAGE_VCARD_BYTES;

/** Resolve a Desktop sidecar inside the exact export containing result.json. */
export const readTelegramArchiveContact = async (message, context) => {
  const {
    contact_information: info,
    contact_vcard: name,
    contact_vcard_file_size: size,
    ...fields
  } = message;
  const entry = context?.entryName;
  if (
    !info ||
    fields.contact !== undefined ||
    fields.media?.className === 'MessageMediaContact' ||
    typeof name !== 'string' ||
    name.length > 200 ||
    !desktopCardPath.test(name) ||
    !validCardSize(size) ||
    typeof entry !== 'string' ||
    !/(?:^|\/)result\.json$/iu.test(entry)
  ) {
    return message;
  }
  const root = entry.slice(0, -'result.json'.length);
  try {
    const bytes = await context.readExact?.(
      root + name,
      MAX_MESSAGE_VCARD_BYTES,
      size
    );
    if (bytes) {
      const vcard = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      return { ...fields, contact: { phone_number: info.phone_number, vcard } };
    }
  } catch {
    // Keep the unresolved sidecar as a refusal in the normalized message.
  }
  return message;
};

const inlineVcard = (text) =>
  text === undefined || text === '' ? [] : vcardMessageTargets(text);

/** Match explicit Bot API, MTProto and Desktop export contact-card shapes. */
export const telegramContactTargets = (raw) => {
  const bot = raw.contact !== undefined;
  const mtproto = raw.media?.className === 'MessageMediaContact';
  const archive = raw.contact_information !== undefined;
  if (
    Number(bot) + Number(mtproto) + Number(archive) > 1 ||
    raw.contact_vcard !== undefined ||
    raw.contact_vcard_file_size !== undefined
  ) {
    // The JSON importer has no evidence for the contents of a vCard sidecar.
    throw invalid();
  }
  if (bot) {
    return [
      contactMessageTarget('tel', raw.contact?.phone_number),
      ...inlineVcard(raw.contact?.vcard),
    ];
  }
  if (mtproto) {
    return [
      contactMessageTarget('tel', raw.media.phoneNumber),
      ...inlineVcard(raw.media.vcard),
    ];
  }
  return archive
    ? [contactMessageTarget('tel', raw.contact_information?.phone_number)]
    : undefined;
};

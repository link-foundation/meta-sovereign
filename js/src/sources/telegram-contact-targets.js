import {
  contactMessageTarget,
  httpMessageTarget,
} from '../message-link-targets.js';
import { parseVcard } from './vcard.js';

const cardProperties = new Set([
  'VERSION',
  'FN',
  'N',
  'UID',
  'TEL',
  'EMAIL',
  'URL',
  'ORG',
  'TITLE',
  'NICKNAME',
  'ADR',
]);
const invalid = () =>
  Object.assign(new Error('Telegram contact destinations are unverified.'), {
    code: 'question-links-invalid',
  });
const MAX_INLINE_VCARD_BYTES = 64 * 1024;

const inlineVcard = (text) => {
  if (text === undefined || text === '') {
    return [];
  }
  if (
    typeof text !== 'string' ||
    text.length > MAX_INLINE_VCARD_BYTES ||
    new TextEncoder().encode(text).length > MAX_INLINE_VCARD_BYTES
  ) {
    throw invalid();
  }
  let contacts;
  try {
    contacts = parseVcard(text, { allowedProperties: cardProperties });
  } catch (error) {
    if (error.code !== 'bad-vcard') {
      throw error;
    }
    throw invalid();
  }
  if (contacts.length !== 1) {
    throw invalid();
  }
  const [contact] = contacts;
  return [
    ...contact.phones.map((value) => contactMessageTarget('tel', value)),
    ...contact.emails.map((value) => contactMessageTarget('mailto', value)),
    ...contact.urls.map(httpMessageTarget),
  ];
};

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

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
  Object.assign(new Error('Contact card destinations are unverified.'), {
    code: 'question-links-invalid',
  });
export const MAX_MESSAGE_VCARD_BYTES = 64 * 1024;

/** Literal destinations from one verified contact card. */
export const vcardMessageTargets = (text) => {
  if (
    typeof text !== 'string' ||
    text.length > MAX_MESSAGE_VCARD_BYTES ||
    new TextEncoder().encode(text).length > MAX_MESSAGE_VCARD_BYTES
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

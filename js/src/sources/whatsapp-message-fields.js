import { contactMessageTarget } from '../message-link-targets.js';

const caption = (message) =>
  ['image', 'video', 'document'].includes(message.type)
    ? message[message.type]?.caption
    : undefined;

export const whatsappMessageBody = (message) =>
  message.text?.body ||
  message.button?.text ||
  message.interactive?.button_reply?.title ||
  message.interactive?.list_reply?.title ||
  (caption(message) ?? message.caption ?? message.body ?? '');

export const isWhatsappInteractionReply = (message) =>
  message.raw?.type === 'button' || message.raw?.type === 'interactive';

const invalid = () => {
  throw Object.assign(
    new Error('WhatsApp message destinations are unverified.'),
    { code: 'question-links-invalid' }
  );
};
const record = (value) =>
  value && typeof value === 'object' && !Array.isArray(value);
const records = (values) => {
  if (!Array.isArray(values) || values.length > 20 || !values.every(record)) {
    invalid();
  }
  return values;
};

const webDestination = (value) => {
  if (
    typeof value !== 'string' ||
    value.length > 2000 ||
    !/^https?:\/\//iu.test(value) ||
    /\s/u.test(value)
  ) {
    invalid();
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    invalid();
  }
  if (url.username || url.password) {
    invalid();
  }
  return value;
};

const referralDestination = (referral) => {
  if (!record(referral)) {
    invalid();
  }
  return webDestination(referral.source_url);
};

const contactDestinations = (contacts) => {
  const websites = [];
  const addresses = [];
  for (const { urls = [], emails = [], phones = [] } of records(contacts)) {
    for (const { url } of records(urls)) {
      websites.push(webDestination(url));
    }
    for (const { email } of records(emails)) {
      addresses.push(contactMessageTarget('mailto', email));
    }
    for (const { phone } of records(phones)) {
      // Only an explicit number supplies a telephone destination.
      addresses.push(contactMessageTarget('tel', phone));
    }
  }
  return [...websites, ...addresses];
};

/** Keep action URLs distinct from temporary media returned by the provider. */
export const whatsappMessageTargets = ({
  raw,
  body,
  attachments,
  links: storedLinks,
}) => {
  if (
    (storedLinks === undefined || storedLinks?.length === 0) &&
    Array.isArray(attachments) &&
    attachments.some(
      (part) =>
        part?.type === 'contact' && [undefined, 'file'].includes(part.kind)
    )
  ) {
    invalid();
  }
  if (!raw) {
    return undefined;
  }
  const suppliedCaption = caption(raw);
  if (raw.type === 'unknown' || (suppliedCaption && suppliedCaption !== body)) {
    invalid();
  }
  const links =
    raw.referral === undefined ? [] : [referralDestination(raw.referral)];
  if (raw.type === 'contacts') {
    links.push(...contactDestinations(raw.contacts));
  }
  if (links.length && whatsappMessageBody(raw) !== body) {
    invalid();
  }
  return links.length ? links : undefined;
};

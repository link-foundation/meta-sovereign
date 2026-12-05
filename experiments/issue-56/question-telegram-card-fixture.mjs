import { telegramDialogLinks } from '../../js/src/sources/telegram-account.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { normalizeAutomation } from '../../js/src/automation/automations.js';
import {
  telegramSource,
  telegramUpdatesToLinks,
} from '../../js/src/sources/telegram.js';
import {
  apiContact,
  apiContactTargets,
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from './question-api-links-fixture.mjs';

export const telegramCardTargets = [
  apiContactTargets.phone,
  apiContactTargets.email,
  apiLink.first,
];

const start = Date.parse('2026-11-15T00:00:00Z') / 1000;
const vcard = (url) =>
  [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'FN:Fixture Recruiter',
    `TEL;TYPE=WORK:${apiContact.phone}`,
    `EMAIL:${apiContact.email}`,
    `URL:${url}`,
    'END:VCARD',
  ].join('\r\n');

export const telegramCardTurn = async (
  kind,
  {
    url = apiLink.first,
    phone = apiContact.phone,
    card = vcard(url),
    sidecar = {},
  } = {}
) => {
  if (kind === 'mtproto') {
    return telegramDialogLinks({ id: 7, isUser: true }, [
      {
        id: 1,
        date: start,
        message: '',
        media: {
          className: 'MessageMediaContact',
          phoneNumber: phone,
          vcard: card,
        },
      },
      { id: 2, date: start + 1, message: apiLink.question },
    ]);
  }
  if (kind === 'archive') {
    return telegramSource.parseArchive({
      id: 7,
      type: 'personal_chat',
      messages: [
        { text: '', contact_information: { phone_number: phone }, ...sidecar },
        { text: apiLink.question },
      ].map((message, index) => ({
        ...message,
        id: index + 1,
        type: 'message',
        from_id: 'user8',
        date: new Date((start + index) * 1000).toISOString(),
      })),
    });
  }
  return telegramUpdatesToLinks(
    [
      { contact: { phone_number: phone, first_name: 'Fixture', vcard: card } },
      { text: apiLink.question },
    ].map((message, index) => ({
      update_id: index + 1,
      message: {
        ...message,
        message_id: index + 1,
        date: start + index,
        from: { id: 8 },
        chat: { id: 7, type: 'private' },
      },
    }))
  );
};

export const seedTelegramCardStore = async (messages) => {
  const store = createMemoryStore();
  await store.putMany([
    apiLinkRule,
    normalizeAutomation(apiLinkAutomation),
    ...(messages ?? (await telegramCardTurn('bot'))),
  ]);
  return store;
};

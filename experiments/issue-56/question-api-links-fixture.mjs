import {
  telegramSource,
  telegramUpdatesToLinks,
} from '../../js/src/sources/telegram.js';
import { buildMessageLink } from '../../js/src/sources/link.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { normalizeAutomation } from '../../js/src/automation/automations.js';

export const apiLink = {
  question: 'Do you have experience?',
  first: 'https://example.test/assignment?revision=One#Review',
  second: 'https://example.test/assignment?revision=Two#Review',
};
export const apiLinkRule = {
  id: 'qa-rule:api-links',
  question: apiLink.question,
  answers: [{ text: 'Yes', approved: true }],
};
export const apiLinkAutomation = {
  id: 'automation:api-links',
  name: 'API link review',
  mode: 'auto',
  action: { kind: 'answer-questions' },
  conditions: { mutual: false, cooldownDays: 0 },
};

export const apiContact = {
  phone: '+1 202 555 0146',
  email: 'Team@example.test',
};
export const apiContactTargets = {
  phone: 'tel:+12025550146',
  email: 'mailto:Team@example.test',
};
export const contactQuestion = (kind = 'phone') =>
  `Do you have experience with ${apiContact[kind]}?`;
export const apiContactRule = {
  ...apiLinkRule,
  id: 'qa-rule:telegram-contact',
  question: contactQuestion(),
};

export const seedApiLinkStore = async () => {
  const store = createMemoryStore();
  for (const record of [
    apiLinkRule,
    await apiLinkMessage(),
    normalizeAutomation(apiLinkAutomation),
  ]) {
    await store.put(record);
  }
  return store;
};

/** Actual import adapters, plus the stored MTProto shape, without live accounts. */
const telegramMessage = async (
  kind,
  { question, entity, mtproto, segment }
) => {
  const timestamp = '2026-11-15T00:00:00Z';
  if (kind === 'archive') {
    const [message] = await telegramSource.parseArchive({
      id: 7,
      type: 'personal_chat',
      messages: [
        {
          id: 1,
          type: 'message',
          from_id: 'user8',
          date: timestamp,
          text: [
            question.slice(0, entity.offset),
            segment,
            question.slice(entity.offset + entity.length),
          ],
        },
      ],
    });
    return message;
  }
  if (kind === 'mtproto') {
    return buildMessageLink({
      source: 'telegram',
      externalId: '1',
      sender: '8',
      chat: '7',
      body: question,
      timestamp,
      raw: {
        message: question,
        entities: [mtproto],
      },
    });
  }
  const [message] = telegramUpdatesToLinks([
    {
      update_id: 1,
      message: {
        message_id: 1,
        date: Date.parse(timestamp) / 1000,
        chat: { id: 7, type: 'private' },
        from: { id: 8 },
        ...(kind === 'caption'
          ? { caption: question, caption_entities: [entity] }
          : { text: question, entities: [entity] }),
      },
    },
  ]);
  return message;
};

export const apiLinkMessage = (kind = 'bot', target = apiLink.first) => {
  const question = apiLink.question;
  const offset = question.indexOf('experience');
  const range = { offset, length: 10 };
  return telegramMessage(kind, {
    question,
    entity: { type: 'text_link', ...range, url: target },
    mtproto: { className: 'MessageEntityTextUrl', ...range, url: target },
    segment: { type: 'text_link', text: 'experience', href: target },
  });
};

export const apiContactMessage = (kind = 'bot', contact = 'phone') => {
  const text = apiContact[contact];
  const question = contactQuestion(contact);
  const range = { offset: question.indexOf(text), length: text.length };
  return telegramMessage(kind, {
    question,
    entity: { type: contact === 'phone' ? 'phone_number' : 'email', ...range },
    mtproto: {
      className:
        contact === 'phone' ? 'MessageEntityPhone' : 'MessageEntityEmail',
      ...range,
    },
    segment: { type: contact, text },
  });
};

export const seedApiContactStore = async () => {
  const store = createMemoryStore();
  await store.put(apiContactRule);
  await store.put(await apiContactMessage());
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from './question-api-links-fixture.mjs';
import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { buildMessageLink } from '../../js/src/sources/link.js';
import {
  telegramSource,
  telegramUpdatesToLinks,
} from '../../js/src/sources/telegram.js';

const timestamp = '2026-11-15T00:00:00Z';
const text = 'Review assignment';

export const telegramButtonMessage = async (
  kind,
  destination = apiLink.first
) => {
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
          text: apiLink.question,
          inline_bot_buttons: [[{ text, type: 'url', data: destination }]],
        },
      ],
    });
    return message;
  }
  if (kind === 'legacy' || kind === 'current') {
    const button =
      kind === 'legacy'
        ? { text, className: 'KeyboardButtonUrl', url: destination }
        : {
            text,
            className: 'KeyboardInlineButton',
            type: { className: 'InlineButtonTypeUrl', url: destination },
          };
    return buildMessageLink({
      source: 'telegram',
      externalId: '1',
      sender: '8',
      chat: '7',
      body: apiLink.question,
      timestamp,
      raw: {
        message: apiLink.question,
        replyMarkup: {
          className: 'ReplyInlineMarkup',
          rows: [{ className: 'KeyboardButtonRow', buttons: [button] }],
        },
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
        [kind === 'caption' ? 'caption' : 'text']: apiLink.question,
        reply_markup: { inline_keyboard: [[{ text, url: destination }]] },
      },
    },
  ]);
  return message;
};

export const seedTelegramButtonStore = async () => {
  const store = createMemoryStore();
  await store.put(apiLinkRule);
  await store.put(await telegramButtonMessage('bot'));
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

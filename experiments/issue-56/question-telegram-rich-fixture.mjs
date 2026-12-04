import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { telegramDialogLinks } from '../../js/src/sources/telegram-account.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import {
  apiLink,
  apiLinkAutomation,
  apiLinkRule,
} from './question-api-links-fixture.mjs';

export const plain = (text) => ({ className: 'TextPlain', text });
export const paragraph = (text) => ({ className: 'PageBlockParagraph', text });
export const anchoredQuestion = (url) => ({
  className: 'TextUrl',
  url,
  text: plain(apiLink.question),
});
export const richTelegramMessage = (blocks, extra = {}) => {
  const [message] = telegramDialogLinks({ id: 7, isUser: true }, [
    {
      id: 1,
      className: 'Message',
      date: 1794700800,
      message: '',
      richMessage: { className: 'RichMessage', blocks, ...extra },
    },
  ]);
  return message;
};

export const seedTelegramRichStore = async () => {
  const store = createMemoryStore();
  await store.put(apiLinkRule);
  await store.put(
    richTelegramMessage([paragraph(anchoredQuestion(apiLink.first))])
  );
  await store.put(normalizeAutomation(apiLinkAutomation));
  return store;
};

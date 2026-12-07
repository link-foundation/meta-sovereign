import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { xDmsToLinks, xToArchive } from '../../js/src/sources/archive/x-dms.js';
import { xUpdatesToLinks } from '../../js/src/sources/x.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

export const chat = '41-52';
export const question = 'Can you share your experience?';
const time = '2026-03-20T12:00:00Z';
export const short = 'https://t.co/AbCd';
export const url = 'https://example.com/question?revision=One';
export const changed = url.replace('One', 'Two');
export const rule = {
  id: 'qa-rule:x-links',
  question,
  answers: [{ text: 'Five years.', approved: true }],
};
export const automation = normalizeAutomation({
  id: 'automation:x-links',
  name: 'X destination review',
  mode: 'auto',
  action: { kind: 'answer-questions' },
  conditions: { mutual: false, cooldownDays: 0 },
});
export const archiveMessage = async (urls, text = question) => {
  const [message] = await xDmsToLinks(
    xToArchive(
      'direct-messages.js',
      JSON.stringify([
        {
          dmConversation: {
            conversationId: chat,
            messages: [
              {
                messageCreate: {
                  id: '21',
                  senderId: '52',
                  text,
                  createdAt: time,
                  urls,
                },
              },
            ],
          },
        },
      ])
    ),
    { state: { self: { accountId: '41' } } }
  );
  return message;
};
export const liveMessage = (entities, extra = {}) =>
  xUpdatesToLinks([
    {
      id: '21',
      sender_id: '52',
      dm_conversation_id: chat,
      event_type: 'MessageCreate',
      created_at: time,
      text: question,
      entities,
      ...extra,
    },
  ])[0];
export const seedXQuestionStore = async () => {
  const store = createMemoryStore();
  await store.putMany([
    rule,
    automation,
    await archiveMessage([{ url: short, expanded: url }]),
  ]);
  return store;
};

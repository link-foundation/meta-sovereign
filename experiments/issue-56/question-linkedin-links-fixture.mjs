import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { linkedinSource } from '../../js/src/sources/linkedin.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

export const question = 'Could you review the assignment?';
export const target =
  'https://example.test/assignment,part;1.pdf?version=One&exercise=WarehouseInventoryAuditScheduleAndRegionalStockReconciliation';
export const source = 'linkedin';
export const chat = 'conversation-7';
export const rule = {
  id: 'qa-rule:linkedin-attachment',
  question,
  answers: [{ text: 'I can review it.', approved: true }],
};
export const automation = normalizeAutomation({
  id: 'automation:linkedin-attachment',
  name: 'LinkedIn attachment review',
  mode: 'auto',
  action: { kind: 'answer-questions' },
  conditions: { mutual: false, cooldownDays: 0 },
});
export const archiveMessage = async (value) => {
  const [message] = await linkedinSource.parseArchive({
    messages: [
      {
        CONVERSATION_ID: chat,
        FROM: 'Recruiter',
        TO: 'Me',
        DATE: '2026-03-20 12:00:00 UTC',
        CONTENT: question,
        FOLDER: 'INBOX',
        ATTACHMENTS: value,
      },
    ],
  });
  return message;
};
export const seedLinkedinQuestionStore = async () => {
  const store = createMemoryStore();
  await store.putMany([rule, automation, await archiveMessage(target)]);
  return store;
};

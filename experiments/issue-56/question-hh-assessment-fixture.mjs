import { normalizeAutomation } from '../../js/src/automation/automations.js';
import { normalizeHhMessages } from '../../js/src/sources/hh-messages.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

export const chat = '12';
export const question = 'Do you have relevant experience?';
export const url = 'https://hh.ru/applicant/assessment/123?revision=One';
export const changed = url.replace('One', 'Two');
export const rule = {
  id: 'qa-rule:hh-assessment',
  question,
  answers: [{ text: 'Five years.', approved: true }],
};
export const automation = normalizeAutomation({
  id: 'automation:hh-assessment',
  name: 'HeadHunter assessment review',
  mode: 'auto',
  action: { kind: 'answer-questions' },
  conditions: { mutual: false, cooldownDays: 0 },
  pacing: { typing: false },
});
export const action = (destination) => ({
  alternate_url: destination,
  enabled: true,
  id: 'proceed',
  name: 'Open assessment',
});
export const assessment = (actions) => [
  { id: '123', name: 'Assessment', actions },
];
export const message = (assessments) =>
  normalizeHhMessages({
    items: [
      {
        id: chat,
        messages: {
          items: [
            {
              id: '21',
              author: { participant_type: 'employer' },
              created_at: '2026-03-20T12:00:00Z',
              state: { id: 'text' },
              text: question,
              assessments,
            },
          ],
        },
      },
    ],
  })[0];
export const seedHhAssessmentStore = async () => {
  const store = createMemoryStore();
  await store.putMany([rule, automation, message(assessment([action(url)]))]);
  return store;
};

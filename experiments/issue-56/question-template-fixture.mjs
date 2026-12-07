/** Finite saved-template examples shared by transport and native UI checks. */
export const templateExample = {
  id: 'location-template',
  pattern: 'ГДЕ … ЖИВЁТ*?',
  question: 'Где вы сейчас живете?',
  answer: 'Живу во Вьетнаме.',
};

export const templateLinkExample = {
  id: 'experience-link-template',
  pattern: 'Do you have https://company.test … experience?',
  question: 'Do you have https://company.test https://other.test experience?',
  answer: 'Five years.',
};

export const templateContactExample = {
  id: 'experience-contact-template',
  pattern: 'Do you have Team* experience?',
  question: 'Do you have Team@example.test experience?',
  answer: 'Five years.',
};

export const templateSmsExample = {
  id: 'sms-destination',
  target: 'sms:+1-202-555-0100',
  reviewMatch: 'approximate',
  pattern: 'Can we use … to submit?',
  question: 'Can we use sms:+1-202-555-0100 to submit?',
  answer: 'Yes, that works.',
};

export const templatePhoneExample = {
  id: 'plain-phone-destination',
  target: '+1 (202) 555-0100',
  reviewMatch: 'unanswered',
  pattern: 'Can we use … to submit?',
  question: 'Can we use +1 (202) 555-0100 to submit?',
  answer: 'Yes, that works.',
};

export const templateAddressExamples = [
  ['ipv4-destination', '192.0.2.1:8080', 'approximate'],
  ['ipv6-destination', '[2001:db8::1]', 'unanswered'],
].map(([id, host, reviewMatch]) => {
  const target = `//${host}/Case`;
  return {
    id,
    host,
    target,
    reviewMatch,
    pattern: 'Can we use … to submit?',
    question: `Can we use ${target} to submit?`,
    answer: 'Yes, that works.',
  };
});

export const templateBareAddressExamples = templateAddressExamples.map(
  (sample) => ({
    ...sample,
    id: `bare-${sample.id}`,
    target: sample.target.slice(2),
    question: sample.question.replace('//', ''),
  })
);

export const templateRequestExample = {
  id: 'experience-request-template',
  pattern: 'Do you have experience? …',
  question: 'Do you have experience? Please book a time.',
  answer: 'Five years.',
};

export const templateAssessmentExample = {
  id: 'experience-assessment-template',
  pattern: 'Do you have experience? …',
  question: 'Do you have experience? Please take the coding assessment.',
  answer: 'Five years.',
};

export const templateMeetingExample = {
  id: 'experience-meeting-template',
  pattern: 'Do you have experience? …',
  question: 'Do you have experience? Let’s hop on Zoom tomorrow.',
  answer: 'Five years.',
};

export const templateBoundaryExample = {
  id: 'experience-boundary-template',
  pattern: 'Do you have experience? …',
  question: 'Do you have experience. Does Tuesday work for you?',
  answer: 'Five years.',
};

export const templateArabicQuestionExample = {
  id: 'experience-arabic-question-template',
  pattern: 'Do you have experience? …',
  question: 'Do you have experience? متى يمكنك البدء في العمل معنا؟',
  answer: 'Five years.',
};

export const exactBoundaryExample = {
  id: 'experience-exact-boundary',
  pattern: 'Do you have experience or can you learn quickly?',
  question: 'Do you have experience? Or can you learn quickly?',
  answer: 'I can learn quickly.',
  beforeMatch: 'exact',
};

export const templatePrefixExample = {
  id: 'experience-prefix-template',
  pattern: '您有相关经验*？',
  question: '您有相关经验请发送简历？',
  answer: '五年。',
};

export const templateRule = (extra = {}) => ({
  id: templateExample.id,
  question: templateExample.pattern,
  answers: [{ text: templateExample.answer, approved: true }],
  ...extra,
});

export const mountTemplateQuestion = (body) => {
  const bubble = document.querySelector('[data-qa="chat-bubble-text"]');
  if (!bubble) {
    throw new Error('Missing synthetic native question');
  }
  bubble.textContent = body;
};

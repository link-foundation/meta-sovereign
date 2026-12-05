import { planAnswer } from '../../js/src/automation/question-answers.js';
import { matchQuestion } from '../../js/src/automation/question-match.js';

const prefix = process.argv.includes('--bare') ? '' : '//';
for (const host of ['192.0.2.1:8080', '[2001:db8::1]']) {
  for (const suffix of ['/Case', '/Case?step=2']) {
    const target = `${prefix}${host}${suffix}`;
    const question = `Can we use ${target} to submit?`;
    for (const pattern of [
      'Can we use … to submit?',
      question.replace('/Case', '/case'),
    ]) {
      const answer = planAnswer(question, {
        rules: [
          {
            id: 'qa-rule:probe',
            question: pattern,
            answers: [{ text: 'Yes, that works.', approved: true }],
          },
        ],
      });
      console.log(
        JSON.stringify({
          pattern,
          question,
          direct: matchQuestion(pattern, question),
          match: answer.match,
          requiresReview: answer.requiresReview,
        })
      );
    }
  }
}

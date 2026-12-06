import test from 'node:test';
import assert from 'node:assert/strict';
import { matchQuestion } from '../src/automation/question-match.js';
import { planAnswer } from '../src/automation/question-answers.js';
import { textLinks, linkOf, textReviewTargets } from '../src/message-links.js';
import { noticeHasLink } from '../src/automation/question-notice-intent.js';
import { planAutomation } from '../src/automation/automations.js';
import {
  templateLinkExample as example,
  templateAddressExamples,
  templateBareAddressExamples,
  templateAssessmentExample,
  templateMeetingExample,
  templateBoundaryExample,
  templateContactExample,
  templatePhoneExample,
  templatePrefixExample,
  templateRequestExample,
  templateSmsExample,
} from '../../experiments/issue-56/question-template-fixture.mjs';

const rule = {
  id: example.id,
  question: example.pattern,
  answers: [{ text: example.answer, approved: true }],
};

test('a reviewed URL cannot authorize an additional template URL', () => {
  assert.equal(matchQuestion(example.pattern, example.question), null);
  const plan = planAnswer(example.question, { rules: [rule] });
  assert.equal(plan.requiresReview, true);
  assert.notEqual(plan.match, 'template');
});

test('template gaps reject bare, international and action links', () => {
  for (const link of [
    'example.com',
    't.me/recruiter',
    'example.zip/manual',
    'resume.pdf',
    'пример.рф/анкета',
    'tg://join/abc',
    'x://join/abc',
    'ftp://example.test/file',
    'mailto:recruiter@example.test',
  ]) {
    assert.equal(
      matchQuestion('Experience … details', `Experience ${link} details`),
      null,
      link
    );
  }
});

test('exact normalization cannot hide path case, scheme or query differences', () => {
  for (const [left, right] of [
    ['https://example.test/Case', 'https://example.test/case'],
    ['https://example.test/path', 'http://example.test/path'],
    ['https://example.test/?a=b', 'https://example.test/?a/b'],
    ['https://example.test/?a=b!', 'https://example.test/?a=b'],
    ['https://example.test/?a=b?', 'https://example.test/?a=b'],
    ['tg://join/abc', 'tg://join:abc'],
  ]) {
    assert.equal(matchQuestion(`Review ${left}`, `Review ${right}`), null);
  }
});

test('a wildcard cannot add a bare email destination', () => {
  const { pattern, question } = templateContactExample;
  assert.equal(matchQuestion(pattern, question), null);
  assert.equal(
    matchQuestion(pattern, 'Do you have Teamwork experience?'),
    'template'
  );
});

test('an exact saved question preserves email local parts and protocol-relative paths', () => {
  assert.equal(
    matchQuestion('Can we use Team@example.rs?', 'Can we use team@example.rs?'),
    null
  );
  assert.equal(
    matchQuestion('Can we use Team@EXAMPLE.rs?', 'Can we use Team@example.rs?'),
    'exact'
  );
  assert.equal(
    matchQuestion(
      'Can we use //portal.example.test/Case?',
      'Can we use //portal.example.test/case?'
    ),
    null
  );
  assert.equal(
    matchQuestion(
      'Can we use //portal.example.test/Case?',
      'Can we use //portal.example.test/Case?'
    ),
    'exact'
  );
  const plan = planAnswer('Can we use //portal.example.test/case?', {
    rules: [{ ...rule, question: 'Can we use //portal.example.test/Case?' }],
  });
  assert.equal(plan.requiresReview, true);
  assert.notEqual(plan.match, 'exact');
});

test('scheme-relative and bare IP destinations require exact review', () => {
  for (const { host, target, pattern, question } of [
    ...templateAddressExamples,
    ...templateBareAddressExamples,
  ]) {
    assert.deepEqual(textReviewTargets(question), [target]);
    const withQuery = `${target}?step=2`;
    assert.deepEqual(textReviewTargets(`Use ${withQuery} to submit`), [
      withQuery,
    ]);
    assert.equal(
      matchQuestion(`Use ${withQuery}`, `Use ${target}?step=3`),
      null
    );
    const authority = target.startsWith('//') ? `//${host}` : host;
    assert.deepEqual(textReviewTargets(`See ${authority}.`), [authority]);
    assert.equal(noticeHasLink({ body: question }), true);
    assert.equal(linkOf(question), null);
    assert.equal(matchQuestion(pattern, question), null);
    assert.equal(
      matchQuestion(question, question.replace('/Case', '/case')),
      null
    );
    assert.equal(matchQuestion(question, question), 'exact');
  }
});

test('bare IP scanning respects numeric bounds and keeps the preview contract', () => {
  assert.deepEqual(
    textReviewTargets('Try (192.0.2.1) or [2001:DB8::1]:8080/Case'),
    ['192.0.2.1', '[2001:DB8::1]:8080/Case']
  );
  assert.deepEqual(textReviewTargets('Build v1.2.3.4 and 999.0.2.1'), []);
  assert.deepEqual(textReviewTargets('Try 192.0.2.1.example/Case'), [
    '192.0.2.1.example/Case',
  ]);
  assert.equal(linkOf('Try 192.0.2.1/docs'), null);
});

test('a saved wildcard cannot absorb a text-message or calling destination', () => {
  for (const target of [
    templateSmsExample.target,
    'sms:+1-202-555-0100?body=Confirm',
    'smsto:+1-202-555-0100',
    'mms:+1-202-555-0100',
    'mmsto:+1-202-555-0100',
    'sip:HR@example.test;transport=tcp',
    'sips:2025550100@example.test',
  ]) {
    const question = `Can we use ${target} to submit?`;
    assert.equal(matchQuestion('Can we use … to submit?', question), null);
    assert.deepEqual(textReviewTargets(question), [target]);
    assert.equal(noticeHasLink({ body: question }), true);
    assert.equal(linkOf(question), null);
    assert.equal(matchQuestion(question, question), 'exact');
  }
});

test('a saved wildcard cannot absorb a visible international phone number', () => {
  const { pattern, target } = templatePhoneExample;
  for (const number of [
    target,
    '+12025550100',
    '+1.202.555.0100',
    '+1\u00a0202\u202f555\u00a00100',
  ]) {
    const observed = `Can we use ${number} to submit?`;
    assert.deepEqual(textReviewTargets(observed), [number]);
    assert.equal(matchQuestion(pattern, observed), null);
    assert.equal(matchQuestion(observed, observed), 'exact');
    assert.equal(noticeHasLink({ body: observed }), true);
    assert.equal(linkOf(observed), null);
  }
  assert.equal(matchQuestion('Use +12025550100?', 'Use 12025550100?'), null);
  assert.deepEqual(
    textReviewTargets('Hours +10–20, tag C++17, budget +1 500 000'),
    []
  );
  assert.deepEqual(
    textReviewTargets('Tag item+12025550100 or +1234567890123456'),
    []
  );
  assert.deepEqual(
    textReviewTargets(
      'Use tel:+12025550100 or https://example.test/+12025550100'
    ),
    ['tel:+12025550100', 'https://example.test/+12025550100']
  );
});

test('exact answers retain action parameters and explicit web schemes', () => {
  for (const [saved, observed] of [
    ['sms:+1-202-555-0100?body=Confirm', 'sms:+1-202-555-0100?body=confirm'],
    ['sip:HR@example.test;transport=TCP', 'sip:HR@example.test;transport=tcp'],
    ['https:Example.test/Case', 'http:Example.test/Case'],
    ['https:/Example.test/Case', 'https:/Example.test/case'],
  ]) {
    assert.deepEqual(textReviewTargets(`Use ${saved}`), [saved]);
    assert.deepEqual(textReviewTargets(`Use ${observed}`), [observed]);
    assert.equal(matchQuestion(`Use ${saved}`, `Use ${observed}`), null);
  }
  assert.equal(
    matchQuestion(
      'Can we use API:GraphQL to submit?',
      'Can we use api:graphql to submit?'
    ),
    'exact'
  );
});

test('unchanged targets and ordinary technical filenames retain matching', () => {
  assert.equal(
    matchQuestion(
      example.pattern,
      'Do you have https://company.test professional experience?'
    ),
    'template'
  );
  assert.equal(
    matchQuestion(
      'Review https://example.test/Case',
      'Review https://example.test/Case'
    ),
    'exact'
  );
  assert.equal(matchQuestion('Where … live?', 'Where you live?'), 'template');
  assert.deepEqual(
    textLinks('Node.js .NET notes.md local.py name@example.test'),
    []
  );
  assert.equal(
    matchQuestion('Node.js experience?', 'node.js experience?'),
    'exact'
  );
});

for (const [sample, expectedDrafts, name] of [
  [example, 1, 'changed destinations require review'],
  [templateRequestExample, 0, 'an added request holds the old answer'],
  [templateAssessmentExample, 0, 'an added assessment holds the old answer'],
  [templateMeetingExample, 0, 'an added meeting holds the old answer'],
  [templateBoundaryExample, 0, 'a new question holds the old answer'],
  [templatePrefixExample, 0, 'a joined request holds the old answer'],
  ...[...templateAddressExamples, ...templateBareAddressExamples].map(
    (sample) => [sample, 1, `a new ${sample.id} requires review`]
  ),
  [templateSmsExample, 1, 'a new text-message destination requires review'],
  [templatePhoneExample, 1, 'a new visible phone number requires review'],
  [
    templateContactExample,
    1,
    'an added bare email address holds the old answer',
  ],
]) {
  test(`shared provider plans: ${name}`, () => {
    for (const source of [
      'hh',
      'telegram',
      'vk',
      'email',
      'facebook',
      'whatsapp',
    ]) {
      const plan = planAutomation(
        [
          {
            id: `qa-rule:${sample.id}`,
            question: sample.pattern,
            answers: [{ text: sample.answer, approved: true }],
          },
          {
            id: `msg:${source}:7:1`,
            source,
            chat: '7',
            sender: 'them',
            body: sample.question,
            timestamp: new Date().toISOString(),
          },
        ],
        {
          id: sample.id,
          mode: 'auto',
          action: { kind: 'answer-questions' },
          conditions: { mutual: false, cooldownDays: 0 },
        },
        { self: ['me'], targets: [{ source, chat: '7' }] }
      );
      assert.equal(plan.drafts.length, expectedDrafts, source);
      for (const draft of plan.drafts) {
        assert.equal(draft.answer.requiresReview, true, source);
        assert.notEqual(draft.answer.match, 'template', source);
      }
    }
  });
}

test('shared link scanning retains every target while HTTP previews skip action schemes', () => {
  const input =
    'tg://join/abc mailto:recruiter@example.test https://example.test/Case, example.org/a https://example.test/Case';
  assert.deepEqual(textLinks(input), [
    'tg://join/abc',
    'mailto:recruiter@example.test',
    'https://example.test/Case,',
    'example.org/a',
    'https://example.test/Case',
  ]);
  assert.equal(linkOf(input), 'https://example.test/Case');
  assert.equal(linkOf('tg://join/abc notes.md'), null);
  assert.equal(linkOf('prefix_example.com'), null);
  assert.equal(linkOf('Пример: пример.рф/путь.'), 'пример.рф/путь');
});

test('review scans raw contact destinations without offering HTTP previews', () => {
  assert.deepEqual(
    textReviewTargets(
      '<Иван+команда@пример.рф>, Team@example.rs? //portal.example.test/Case'
    ),
    ['Иван+команда@пример.рф', 'Team@example.rs', '//portal.example.test/Case']
  );
  assert.equal(linkOf('Team@example.rs //portal.example.test/Case'), null);
  assert.equal(noticeHasLink({ body: 'Team@example.rs' }), true);
});

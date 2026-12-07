import test from 'node:test';
import assert from 'node:assert/strict';
import { planAnswer } from '../src/automation/question-answers.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { normalizeAutomation } from '../src/automation/automations.js';
import { assertQuestionPreviewSurfaces } from './helpers/question-surfaces.mjs';
import {
  salaryOptionConfig as salary,
  salaryBothQuestion as question,
  salaryCapChoice,
  salaryFloorChoice,
  salaryPairedChoice,
  salaryIncompleteChoice,
} from '../../experiments/issue-56/salary-option-fixture.mjs';

test('salary alternatives and unrelated numeric labels never become intervals', () => {
  for (const choice of [
    'USD 5000 or 8000',
    'USD 5000 and 8000',
    'USD 5000 / 8000',
    'USD 5000 + 8000',
    'USD 5000 либо 8000',
    'USD 5000 или 8000',
    'USD 5000, bonus 8000',
    'USD 5000 before tax, 8000 after tax',
  ]) {
    for (const [prompt, questionMode] of [
      [question, 'chat'],
      [question, 'field'],
      ['What salary in USD net do you expect?', 'chat'],
      ['What salary in USD net do you expect?', 'field'],
    ]) {
      const result = planAnswer(prompt, {
        salary,
        options: [choice],
        questionMode,
      });
      assert.equal(result.text, '', choice);
      assert.equal(result.complete, false, choice);
      assert.equal(result.requiresReview, true, choice);
    }
  }
});

test('explicit salary intervals preserve currencies, scales and range connectors', () => {
  for (const choice of [
    'USD 5000–8000',
    '$5000—$8000',
    'USD 5k - USD 8k',
    'from 5000 USD to 8000 USD',
    'between USD 5000 and USD 8000',
    'от 5000 USD до 8000 USD',
    'между 5000 USD и 8000 USD',
    'USD 5000–8000 net and gross',
  ]) {
    const result = planAnswer(question, { salary, options: [choice] });
    assert.equal(result.text, choice);
    assert.equal(result.requiresReview, false);
  }
});

test('a qualifier on a two-number salary range requires review', () => {
  const valid = 'USD 5000–8000';
  for (const choice of [
    'Under USD 5000–8000',
    'USD 5000–8000 and above',
    'No more than USD 5000–8000',
    'USD 5000–8000 or less',
    'Свыше 5000–8000 USD',
    '5000–8000 USD или выше',
    '5000–8000 USD или ниже',
  ]) {
    for (const questionMode of ['chat', 'field']) {
      const result = planAnswer(question, {
        salary,
        options: [choice],
        questionMode,
      });
      assert.equal(result.text, '', choice);
      assert.equal(result.requiresReview, true, choice);
      const unambiguous = planAnswer(question, {
        salary,
        options: [choice, valid],
        questionMode,
      });
      assert.equal(unambiguous.text, valid, choice);
    }
  }
});

test('paired salary bounds respect inclusivity regardless of order', () => {
  const prompt = 'What salary in USD net do you expect?';
  for (const questionMode of ['chat', 'field']) {
    for (const choice of [
      salaryPairedChoice,
      '> USD 5000 and <= USD 6000',
      'Не более 8000 USD и не менее 6000 USD',
      'At least USD 6000 or more',
    ]) {
      const result = planAnswer(prompt, {
        salary,
        options: [choice],
        questionMode,
      });
      assert.equal(result.text, choice);
      assert.equal(result.salary.option.contained, true);
      assert.equal(result.requiresReview, false);
    }
  }
});

test('an exclusive paired endpoint misses the target exactly on it', () => {
  const prompt = 'What salary in USD net do you expect?';
  const choice = 'Less than USD 6000 and more than USD 5000';
  const options = [choice];
  const chat = planAnswer(prompt, { salary, options, questionMode: 'chat' });
  assert.equal(chat.text, '');
  assert.equal(chat.requiresReview, true);
  const form = planAnswer(prompt, { salary, options, questionMode: 'field' });
  assert.equal(form.text, choice);
  assert.equal(form.salary.option.contained, false);
  assert.equal(form.requiresReview, true);
});

test('conflicting or incomplete salary bounds require review', () => {
  const prompt = 'What salary in USD net do you expect?';
  for (const questionMode of ['chat', 'field']) {
    for (const choice of [
      salaryIncompleteChoice,
      'Не более 8000 USD и не менее согласованной суммы',
      '> USD 6000 and < USD 6000',
      'At least USD 8000 and at most USD 6000',
      'At least USD 5000 and at least USD 6000',
      'At most USD 8000 and at most USD 6000',
      'At least USD 6000 and at most CAD 8000',
      '<= USD 6000 or above',
    ]) {
      const result = planAnswer(prompt, {
        salary,
        options: [choice],
        questionMode,
      });
      assert.equal(result.text, '', choice);
      assert.equal(result.requiresReview, true, choice);
    }
  }
});

test('common English and Russian qualifiers preserve inclusive boundaries', () => {
  const prompt = 'What salary in USD net do you expect?';
  for (const choice of [
    'At most USD 6000',
    'No higher than USD 6000',
    'No lower than USD 6000',
    'Не более 6000 USD',
    'Не выше 6000 USD',
    'Не меньше 6000 USD',
    'Не ниже 6000 USD',
    'USD 6000 or less',
    '6000 USD или ниже',
  ]) {
    const result = planAnswer(prompt, { salary, options: [choice] });
    assert.equal(result.text, choice);
    assert.equal(result.salary.option.contained, true);
    assert.equal(result.requiresReview, false);
  }
  for (const choice of [
    'At most USD 8000',
    'Не более 8000 USD',
    'Не меньше 5000 USD',
    'USD 8000 or less',
    'USD 8000 and below',
    '8000 USD или менее',
    '8000 USD и ниже',
  ]) {
    const result = planAnswer(prompt, { salary, options: [choice] });
    assert.equal(result.text, choice);
    assert.equal(result.salary.option.contained, true);
  }
  for (const choice of ['USD 5000 or less', '5000 USD или ниже']) {
    const result = planAnswer(prompt, { salary, options: [choice] });
    assert.equal(result.text, '', choice);
    assert.equal(result.requiresReview, true, choice);
  }
});

test('invalid numeric alternatives cannot compete with a valid current salary band', () => {
  const valid = 'USD 5000–8000';
  for (const questionMode of ['chat', 'field']) {
    const result = planAnswer(question, {
      salary,
      options: ['USD 5000 or 8000', valid],
      questionMode,
    });
    assert.equal(result.text, valid);
    assert.equal(result.complete, true);
    assert.equal(result.salary.option.contained, true);
  }
});

test('a tax qualifier does not turn a fixed salary into an upper bound', () => {
  const prompt = 'Какую зарплату в USD до вычета налогов вы ожидаете?';
  for (const qualifier of [
    'до вычета налогов',
    'до уплаты налогов',
    'до налогов',
    'до НДФЛ',
  ]) {
    const fixed = `USD 8000 ${qualifier}`;
    const valid = `USD 7100 ${qualifier}`;
    for (const questionMode of ['chat', 'field']) {
      const result = planAnswer(prompt, {
        salary,
        options: [fixed, valid],
        questionMode,
      });
      assert.equal(result.text, valid, qualifier);
      assert.equal(result.salary.option.contained, true);
    }
    const capped = `До 8000 USD ${qualifier}`;
    const result = planAnswer(prompt, { salary, options: [capped] });
    assert.equal(result.text, capped, qualifier);
    assert.equal(result.requiresReview, false);
  }
});

test('no more than and no less than preserve inclusive salary boundaries', () => {
  const prompt = 'What salary in USD net do you expect?';
  for (const [options, expected] of [
    [[salaryCapChoice, salaryFloorChoice], salaryFloorChoice],
    [
      ['No less than USD 7000', 'No more than USD 6000'],
      'No more than USD 6000',
    ],
  ]) {
    for (const questionMode of ['chat', 'field']) {
      const result = planAnswer(prompt, { salary, options, questionMode });
      assert.equal(result.text, expected);
      assert.equal(result.salary.option.contained, true);
    }
  }
});

test('signed negative options are not salary points or bands', () => {
  const prompt = 'What salary in USD net do you expect?';
  for (const choice of [
    'USD -6000',
    '−USD 6000',
    'USD -5000–8000',
    'USD 5000–−8000',
    'USD up to -8000',
  ]) {
    const valid = 'USD 5500–7500';
    const result = planAnswer(prompt, { salary, options: [choice, valid] });
    assert.equal(result.text, valid, choice);
    const held = planAnswer(prompt, {
      salary,
      options: [choice],
      questionMode: 'field',
    });
    assert.equal(held.text, '', choice);
    assert.equal(held.requiresReview, true);
  }
});

test(
  'salary range syntax is shared by CLI, offline and both Lino preview formats',
  { timeout: 15000 },
  async () => {
    const store = createMemoryStore();
    await store.put(
      normalizeAutomation({
        id: 'salary-range-syntax',
        action: { kind: 'answer-questions', salary },
      })
    );
    const before = JSON.stringify(await store.query(() => true));
    for (const [prompt, options] of [
      [question, ['USD 5000 or 8000']],
      [question, ['Under USD 5000–8000']],
      ['What salary in USD net do you expect?', ['USD −6000']],
      ['What salary in USD net do you expect?', [salaryIncompleteChoice]],
      [
        'Какую зарплату в USD до вычета налогов вы ожидаете?',
        ['USD 8000 до вычета налогов'],
      ],
    ]) {
      await assertQuestionPreviewSurfaces({
        store,
        automationId: 'salary-range-syntax',
        input: { question: prompt, salary, options },
        verify(answer) {
          assert.equal(answer.text, '');
          assert.equal(answer.complete, false);
          assert.equal(answer.requiresReview, true);
        },
      });
    }
    await assertQuestionPreviewSurfaces({
      store,
      automationId: 'salary-range-syntax',
      input: {
        question: 'What salary in USD net do you expect?',
        salary,
        options: [salaryCapChoice, salaryFloorChoice],
      },
      verify(answer) {
        assert.equal(answer.text, salaryFloorChoice);
        assert.equal(answer.complete, true);
        assert.equal(answer.salary.option.contained, true);
      },
    });
    await assertQuestionPreviewSurfaces({
      store,
      automationId: 'salary-range-syntax',
      input: { question, salary, options: [salaryPairedChoice] },
      verify(answer) {
        assert.equal(answer.text, salaryPairedChoice);
        assert.equal(answer.complete, true);
        assert.equal(answer.salary.option.contained, true);
      },
    });
    assert.equal(JSON.stringify(await store.query(() => true)), before);
  }
);

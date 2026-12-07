import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { listAnswerRules } from '../../src/automation/question-store.js';
import { applicationNativeFixture } from '../../../experiments/issue-56/application-native-fixture.mjs';
import {
  nativeApplicationForm,
  nativeApplicationReviewRequest,
  nativeApplicationSubmission,
} from './application-native-request.mjs';

const request = nativeApplicationReviewRequest;
const observed = async (fixture) =>
  (await listAnswerRules(fixture.store)).flatMap((rule) =>
    rule.answers
      .filter((answer) => !answer.approved)
      .map((answer) => ({
        question: rule.question,
        text: answer.text,
        count: answer.count,
      }))
  );
const expectObservation = async (fixture, text) => {
  for (let attempt = 0; attempt < 40; attempt++) {
    const proposals = await observed(fixture);
    if (proposals.some((proposal) => proposal.text === text)) {
      return;
    }
    await delay(100);
  }
  assert.fail(`Missing unapproved proposal for fixture answer "${text}".`);
};

const openForm = async (fixture, browser, popup, testMode) => {
  const opened = await request(fixture, 'open', null, { testMode });
  const page = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
  if (testMode) {
    await page.evaluate(() => globalThis.openApplication());
    return { page, receipt: await request(fixture, 'read', opened) };
  }
  const receipt = await request(fixture, 'advance', opened, {
    action: 'enter',
    confirm: true,
  });
  return {
    receipt,
    page: popup ? page : nativeApplicationForm(browser),
  };
};

const verifyOwnerAnswers = async (browser, popup) => {
  const outcomes = [];
  const fixture = await applicationNativeFixture(browser, {
    popup,
    onApplicationClose: (outcome) => outcomes.push(outcome),
  });
  const answer = 'Built a synthetic reporting service.';
  try {
    const { page, receipt } = await openForm(fixture, browser, popup, false);
    assert.equal(receipt.state, 'review');
    let reviewed = await request(fixture, 'prefill', receipt, {
      part: 'answers',
      confirm: true,
    });
    const input = page.locator('#experience');
    assert.equal(
      await input.inputValue(),
      'Five years building Python services.'
    );
    await page.evaluate(() => {
      const input = document.querySelector('#experience');
      input.value = 'Synthetic script value.';
      input.dispatchEvent(new globalThis.Event('input', { bubbles: true }));
    });
    await delay(1100);
    assert.deepEqual(await observed(fixture), []);
    await input.fill(answer);
    reviewed = await request(fixture, 'read', reviewed);
    await expectObservation(fixture, answer);
    await page.locator('#header').fill('Unrelated search.');
    assert.equal(await input.inputValue(), answer);
    await input.fill(answer);
    await delay(1100);
    assert.deepEqual(await observed(fixture), [
      { question: 'Recent experience', text: answer, count: 1 },
    ]);

    await input.fill('Do not learn across a verification hold.');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<label>Verification<input name="captchaText"></label>'
      );
      Object.defineProperty(
        document.querySelector('[name="captchaText"]'),
        'value',
        {
          get() {
            throw new Error('Verification contents were read.');
          },
        }
      );
    });
    await delay(1100);
    assert.equal((await observed(fixture)).length, 1);
    await page.evaluate(() =>
      document.querySelector('[name="captchaText"]').parentElement.remove()
    );
    await input.fill('Do not learn across a remounted question.');
    await page.evaluate(() => {
      const input = document.querySelector('#experience');
      input.replaceWith(input.cloneNode(true));
    });
    await delay(1100);
    assert.equal((await observed(fixture)).length, 1);
    if (!popup) {
      reviewed = await verifyNativeChoices(page, fixture, reviewed);
    }
    assert.deepEqual(await nativeApplicationSubmission(page), {
      attempts: 0,
      letter: null,
    });
    await request(fixture, 'close', reviewed);
    assert.equal(page.isClosed(), true);
    assert.equal(outcomes[0].attempts, 0);
    assert.deepEqual(fixture.errors, []);
    return {
      popup,
      observed: (await observed(fixture)).length,
      submissions: 0,
      closed: true,
    };
  } finally {
    await fixture.close();
  }
};

const verifyNativeChoices = async (page, fixture, receipt) => {
  await page.evaluate(() => {
    document
      .querySelector('[data-qa="task-body"]')
      .insertAdjacentHTML(
        'beforeend',
        '<fieldset><legend>Preferred contract</legend><label><input type="radio" name="contract">Part time</label><label><input type="radio" name="contract">Full time</label></fieldset><label>Preferred office<select size="3"><option value="" selected>Choose one</option><option>Hybrid</option><option>Remote</option></select></label>'
      );
  });
  const updated = await request(fixture, 'read', receipt);
  assert.equal(updated.state, 'review');
  await page.evaluate(() => {
    Object.defineProperty(document.querySelector('#header'), 'value', {
      configurable: true,
      get() {
        throw new Error('Unrelated search contents were read.');
      },
    });
  });
  await page.locator('#experience').fill('An intermediate owner answer.');
  await page.locator('#experience').fill('A revised synthetic owner answer.');
  await page.getByLabel('Full time').check();
  const office = page.getByLabel('Preferred office');
  // Use native listbox navigation. Collapsed select menus handle End differently.
  await office.press('ArrowDown');
  assert.equal(await office.inputValue(), 'Hybrid');
  await expectObservation(fixture, 'A revised synthetic owner answer.');
  await expectObservation(fixture, 'Full time');
  await expectObservation(fixture, 'Hybrid');
  assert.deepEqual(
    (await observed(fixture)).map(({ text, count }) => [text, count]).sort(),
    [
      ['A revised synthetic owner answer.', 1],
      ['Built a synthetic reporting service.', 1],
      ['Full time', 1],
      ['Hybrid', 1],
    ]
  );
  await page.evaluate(() => {
    delete document.querySelector('#header').value;
  });
  return updated;
};

export const verifyFullFormOwnerAnswers = (browser) =>
  verifyOwnerAnswers(browser, false);
export const verifyPopupOwnerAnswers = (browser) =>
  verifyOwnerAnswers(browser, true);

export const verifyTestModeOwnerAnswers = async (browser) => {
  const fixture = await applicationNativeFixture(browser, { popup: true });
  try {
    const { page } = await openForm(fixture, browser, true, true);
    await page.locator('#experience').fill('Synthetic preview answer.');
    await delay(1100);
    assert.deepEqual(await observed(fixture), []);
    assert.equal((await nativeApplicationSubmission(page)).attempts, 0);
    return { testMode: true, observed: 0, submissions: 0 };
  } finally {
    await fixture.close();
  }
};

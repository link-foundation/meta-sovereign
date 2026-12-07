import { assert } from './e2e-chat.mjs';
import { verifyFormSavedBaseline } from './e2e-form-saved-baseline.mjs';
import { openFormPlan, closeFormReview, decoded } from './e2e-form-review.mjs';
import { encodeWire, LINO_TEXT } from '../../src/transport/lino.js';
import {
  salaryOptionConfig as salary,
  salaryBothChoices,
  salaryGapChoices,
  salaryInclusiveChoice,
  salaryFloorChoice,
  salaryPairedChoice,
} from '../../../experiments/issue-56/salary-option-fixture.mjs';

const capture = async (page) => {
  if (process.env.SALARY_OPTIONS_SCREENSHOT) {
    await page.screenshot({
      path: process.env.SALARY_OPTIONS_SCREENSHOT,
      fullPage: true,
    });
  }
};
const assertUnresolved = (field, message) =>
  assert(
    field?.answer.proposal === null &&
      !field.answer.complete &&
      field.answer.requiresReview,
    message
  );
const assertReviewedValues = (values) =>
  assert(
    values.both === '0' &&
      values.nearest === '1' &&
      values.ambiguous === '' &&
      values.inclusive === 'floor' &&
      values.qualifiedBound === 'floor' &&
      values.qualifiedInterval === '' &&
      values.localizedCeiling === 'ceiling' &&
      values.suffixedInterval === '' &&
      values.suffixedCeiling === 'ceiling' &&
      values.pairedBounds === 'paired' &&
      values.incompleteBounds === '' &&
      values.taxBasis === 'target' &&
      values.negative === '' &&
      values.owner === 'Keep my explanation',
    'only reviewed native salary choices change'
  );

export const verifyFormSalaryOptions = async ({
  page,
  owned,
  fixture,
  base,
  until,
  store,
}) => {
  const initial = await openFormPlan(
    page,
    fixture.url.replace('/application', '/salary-options')
  );
  const owner = owned.at(-1);
  const request = async (action, input) =>
    decoded(
      await page.request.post(`${base}/api/forms/sessions/${action}`, {
        headers: { 'content-type': LINO_TEXT, accept: LINO_TEXT },
        data: encodeWire(input, LINO_TEXT),
      })
    );
  const id = initial.reviewPlan.sessionId;
  const plan = await request('plan', { id, salary });
  await capture(owner.page);
  const {
    both,
    ambiguous,
    inclusive,
    qualifiedBound,
    qualifiedInterval,
    localizedCeiling,
    suffixedInterval,
    suffixedCeiling,
    pairedBounds,
    incompleteBounds,
    taxBasis,
    negative,
  } = Object.fromEntries(plan.fields.map((field) => [field.name, field]));
  const nearest = plan.fields.find(
    (field) => field.name === 'nearest' && field.answer.proposal?.checked
  );
  assert(
    both?.answer.text === salaryBothChoices[0] &&
      both.answer.salary.option.contained,
    'both bases share a unique containing native select option'
  );
  assert(
    nearest?.answer.text === salaryGapChoices[1] &&
      !nearest.answer.salary.option.contained &&
      nearest.answer.reuseRequiresReview,
    'nearest native radio is explicitly held for form review'
  );
  assertUnresolved(
    ambiguous,
    'numeric alternatives remain unresolved in the native select'
  );
  assert(
    taxBasis?.answer.proposal?.value === 'target' &&
      taxBasis.answer.salary.option.contained,
    'a gross salary qualifier preserves the exact native salary amount'
  );
  assertUnresolved(negative, 'a negative salary option is left unresolved');
  assert(
    inclusive?.answer.text === salaryInclusiveChoice &&
      inclusive.answer.salary.option.contained,
    'the inclusive native salary floor contains its exact boundary'
  );
  assert(
    qualifiedBound?.answer.text === salaryFloorChoice &&
      qualifiedBound.answer.salary.option.contained,
    'a ceiling below the target does not compete with the inclusive floor'
  );
  assertUnresolved(qualifiedInterval, 'a qualified interval requires review');
  assertUnresolved(suffixedInterval, 'a qualifying suffix holds the interval');
  assert(
    pairedBounds?.answer.text === salaryPairedChoice &&
      pairedBounds.answer.salary.option.contained,
    'the paired interval includes the target at its inclusive floor'
  );
  assertUnresolved(incompleteBounds, 'an unspecified ceiling requires review');
  assert(
    localizedCeiling?.answer.proposal?.value === 'ceiling' &&
      localizedCeiling.answer.salary.option.contained &&
      suffixedCeiling?.answer.proposal?.value === 'ceiling' &&
      suffixedCeiling.answer.salary.option.contained,
    'both inclusive ceilings contain the target'
  );
  assert(
    (await owner.page.locator('[name="both"]').inputValue()) === '' &&
      (await owner.page.locator('[name="inclusive"]').inputValue()) === '' &&
      (await owner.page.locator('[name="pairedBounds"]').inputValue()) === '' &&
      (await owner.page.locator('[name="incompleteBounds"]').inputValue()) ===
        '' &&
      !(await owner.page.locator('[name="nearest"]:checked').count()),
    'planning has no native effects'
  );
  const input = {
    id,
    planId: plan.reviewPlan.id,
    fields: [
      both.id,
      nearest.id,
      inclusive.id,
      taxBasis.id,
      qualifiedBound.id,
      localizedCeiling.id,
      suffixedCeiling.id,
      pairedBounds.id,
    ],
  };
  const result = await request('apply', input);
  assert(
    result.state === 'applied' &&
      result.receipts.length === input.fields.length &&
      result.receipts.every((item) => item.status === 'applied'),
    'selected salary fields have positive readback receipts'
  );
  const values = await owner.page.evaluate(
    (names) => {
      const { document } = globalThis;
      return {
        ...Object.fromEntries(
          names.map((name) => [
            name,
            document.querySelector(`[name="${name}"]`).value,
          ])
        ),
        nearest: document.querySelector('[name="nearest"]:checked')?.value,
      };
    },
    [
      'both',
      'ambiguous',
      'inclusive',
      'qualifiedBound',
      'qualifiedInterval',
      'localizedCeiling',
      'suffixedInterval',
      'suffixedCeiling',
      'pairedBounds',
      'incompleteBounds',
      'taxBasis',
      'negative',
      'owner',
    ]
  );
  assertReviewedValues(values);
  const events = await owner.page.evaluate(() => globalThis.events.length);
  const recovered = await request('apply', input);
  assert(
    JSON.stringify(recovered.receipts) === JSON.stringify(result.receipts) &&
      (await owner.page.evaluate(() => globalThis.events.length)) === events,
    'retry recovers acknowledged choices'
  );
  await capture(owner.page);
  await closeFormReview(page, until, 'salary option review closed');
  assert(
    owner.closed && fixture.submits === 0,
    'salary browser closes without submission'
  );
  console.log(
    '[forms-salary-options]',
    JSON.stringify({
      both: values.both,
      nearest: values.nearest,
      receipts: result.receipts.length,
      ambiguousHeld: true,
      inclusive: values.inclusive,
      qualifiedBound: values.qualifiedBound,
      qualifiedIntervalHeld: values.qualifiedInterval === '',
      localizedCeiling: values.localizedCeiling,
      suffixedIntervalHeld: values.suffixedInterval === '',
      suffixedCeiling: values.suffixedCeiling,
      pairedBounds: values.pairedBounds,
      incompleteBoundsHeld: values.incompleteBounds === '',
      taxBasis: values.taxBasis,
      negativeHeld: values.negative === '',
      recovered: true,
      closed: owner.closed,
      submissions: fixture.submits,
    })
  );
  await verifyFormSavedBaseline({ page, owned, fixture, until, store });
};

import { mcpInspectionCode } from './mcp-inspection-code.mjs';
import { inspectSalaryFormReview } from './inspect-salary-form-review.mjs';

const inspectSuffix = async (before) => {
  const api = globalThis.__msApi;
  const session = (await api.formsReviews()).sessions.find(
    (item) => item.browserSlot === 'salary-options-mcp'
  );
  const plan = await api.formsPlanReview({
    id: session.id,
    salary: {
      enabled: true,
      approved: true,
      defaultCurrency: 'USD',
      currencies: [{ code: 'USD', keywords: ['USD'], net: 6000, gross: 7100 }],
    },
  });
  const field = (name) => plan.fields.find((item) => item.name === name);
  const interval = field('suffixedInterval');
  const ceiling = field('suffixedCeiling');
  const intervalValue = interval?.answer.proposal?.value ?? null;
  const ceilingValue = ceiling?.answer.proposal?.value ?? null;
  if (
    intervalValue !== (before ? 'interval' : null) ||
    ceilingValue !== (before ? 'fixed' : 'ceiling') ||
    ceiling.answer.salary.option.contained !== !before ||
    (!before && !interval.answer.requiresReview)
  ) {
    throw new Error('Unexpected plans for salary labels with a ceiling suffix');
  }
  const fields = before ? [ceiling.id, interval.id] : [ceiling.id];
  const input = { id: session.id, planId: plan.reviewPlan.id, fields };
  const applied = await api.formsApplyReview(input);
  const recovered = await api.formsApplyReview(input);
  if (
    applied.state !== 'applied' ||
    applied.receipts.length !== fields.length ||
    !applied.receipts.every((receipt) => receipt.status === 'applied') ||
    JSON.stringify(recovered.receipts) !== JSON.stringify(applied.receipts)
  ) {
    throw new Error('The salary choices did not produce recoverable receipts');
  }
  return { before, intervalValue, ceilingValue, recovered: true };
};

process.stdout.write(
  mcpInspectionCode(inspectSalaryFormReview, null, inspectSuffix)
);

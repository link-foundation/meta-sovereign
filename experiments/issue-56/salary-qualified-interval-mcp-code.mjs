import { mcpInspectionCode } from './mcp-inspection-code.mjs';
import { inspectSalaryFormReview } from './inspect-salary-form-review.mjs';

const inspectQualifiedInterval = async (before) => {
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
  const interval = field('qualifiedInterval');
  const ceiling = field('localizedCeiling');
  const intervalValue = interval?.answer.proposal?.value ?? null;
  const ceilingValue = ceiling?.answer.proposal?.value ?? null;
  if (
    intervalValue !== (before ? 'interval' : null) ||
    ceilingValue !== (before ? null : 'ceiling') ||
    !(before ? ceiling : interval).answer.requiresReview
  ) {
    throw new Error('Unexpected proposals for the qualified salary labels');
  }
  const input = {
    id: session.id,
    planId: plan.reviewPlan.id,
    fields: [(before ? interval : ceiling).id],
  };
  const applied = await api.formsApplyReview(input);
  const recovered = await api.formsApplyReview(input);
  if (
    applied.state !== 'applied' ||
    applied.receipts.length !== 1 ||
    applied.receipts[0].status !== 'applied' ||
    JSON.stringify(recovered.receipts) !== JSON.stringify(applied.receipts)
  ) {
    throw new Error('The salary choice did not produce a recoverable receipt');
  }
  return { before, intervalValue, ceilingValue, recovered: true };
};

process.stdout.write(
  mcpInspectionCode(inspectSalaryFormReview, null, inspectQualifiedInterval)
);

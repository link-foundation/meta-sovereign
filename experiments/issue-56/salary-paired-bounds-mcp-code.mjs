import { mcpInspectionCode } from './mcp-inspection-code.mjs';
import { inspectSalaryFormReview } from './inspect-salary-form-review.mjs';

const inspectBounds = async (before) => {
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
  const paired = plan.fields.find((item) => item.name === 'pairedBounds');
  const incomplete = plan.fields.find(
    (item) => item.name === 'incompleteBounds'
  );
  const selected = before ? incomplete : paired;
  const held = before ? paired : incomplete;
  if (
    selected.answer.proposal?.value !== (before ? 'incomplete' : 'paired') ||
    !selected.answer.salary.option.contained ||
    held.answer.proposal !== null ||
    held.answer.complete ||
    !held.answer.requiresReview
  ) {
    throw new Error('Unexpected plans for the paired salary bounds');
  }
  const input = {
    id: session.id,
    planId: plan.reviewPlan.id,
    fields: [selected.id],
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
  return { before, selected: selected.name, held: held.name, recovered: true };
};

process.stdout.write(
  mcpInspectionCode(inspectSalaryFormReview, null, inspectBounds)
);

import { mcpInspectionCode } from './mcp-inspection-code.mjs';
import { inspectSalaryFormReview } from './inspect-salary-form-review.mjs';

const inspectQualifiedBound = async (before) => {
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
  const field = plan.fields.find((item) => item.name === 'qualifiedBound');
  const value = field?.answer.proposal?.value;
  if (value !== (before ? 'cap' : 'floor') || !field.answer.requiresReview) {
    throw new Error('The salary proposal did not match the expected boundary');
  }
  const input = {
    id: session.id,
    planId: plan.reviewPlan.id,
    fields: [field.id],
  };
  const applied = await api.formsApplyReview(input);
  const recovered = await api.formsApplyReview(input);
  if (
    applied.state !== 'applied' ||
    applied.receipts.length !== 1 ||
    applied.receipts[0].status !== 'applied' ||
    JSON.stringify(recovered.receipts) !== JSON.stringify(applied.receipts)
  ) {
    throw new Error(
      'The selected salary band could not be verified and recovered'
    );
  }
  return { before, value, text: field.answer.text, recovered: true };
};

process.stdout.write(
  mcpInspectionCode(inspectSalaryFormReview, null, inspectQualifiedBound)
);

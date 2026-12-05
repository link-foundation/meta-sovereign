/** Verify the plan and the selected native value in an owned fixture. */
export const inspectSalaryOptionBoundaries = async (before) => {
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
  const tax = plan.fields.find((field) => field.name === 'taxBasis');
  const negative = plan.fields.find((field) => field.name === 'negative');
  const taxValue = tax?.answer.proposal?.value ?? null;
  const negativeValue = negative?.answer.proposal?.value ?? null;
  if (
    taxValue !== (before ? null : 'target') ||
    negativeValue !== (before ? 'minus' : null) ||
    !tax?.answer.requiresReview ||
    !negative?.answer.requiresReview
  ) {
    throw new Error('Unexpected Forms salary option proposals');
  }
  const selected = before ? negative : tax;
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
    throw new Error(
      'Selected salary value could not be verified and recovered'
    );
  }
  return { before, taxValue, negativeValue, receipts: 1, recovered: true };
};

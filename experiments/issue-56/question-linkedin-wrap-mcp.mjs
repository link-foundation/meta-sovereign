async (page) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    window.localStorage.setItem('metaSovereignLocale', 'en');
  });
  await page.goto('__FIXTURE__/#/automation');
  await page
    .locator('[data-automation="automation:linkedin-attachment"]')
    .first()
    .click();
  await page
    .locator('form.automation-editor')
    .getByRole('button', { name: 'Preview', exact: true })
    .click();
  const evidence = page.locator('.automation-plan [data-answer-evidence]');
  const link = evidence.locator('[data-question-links] code');
  await link.scrollIntoViewIfNeeded();
  const result = await link.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return {
      target: element.textContent,
      wrapping: window.getComputedStyle(element).overflowWrap,
      lines: range.getClientRects().length,
      width: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      clickable: Boolean(element.querySelector('a')),
    };
  });
  const review = await evidence
    .getByText('Review required before automatic sending.')
    .isVisible();
  if (
    result.lines < 2 ||
    result.width !== 390 ||
    result.viewport !== 390 ||
    result.clickable ||
    !review ||
    errors.length
  ) {
    throw new Error(JSON.stringify({ result, review, errors }));
  }
  return { ...result, review, errors };
};

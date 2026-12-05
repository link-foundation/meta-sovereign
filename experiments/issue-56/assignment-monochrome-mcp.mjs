async (page) => {
  const fixture = new URL(page.url());
  const before = fixture.searchParams.has('before');
  const form = fixture.searchParams.get('fixture');
  const source = new URL('/scan-source-redirect', form).href;
  const resolved = new URL('/scan-instructions.pdf', form).href;
  const softMask = fixture.searchParams.has('soft-mask');
  const rotated = fixture.searchParams.has('rotated-scan');
  const scanKind = rotated
    ? 'rotated-scan'
    : softMask
      ? 'soft-mask'
      : 'monochrome';
  const screenshots = `/tmp/gh-issue-solver-1796301623724/docs/screenshots/issue-56-assignment-${scanKind}`;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      '{"off":true,"v":5}'
    );
  });
  await page.goto(`${fixture.origin}/#/forms`);
  await page.locator('[data-form-url]').fill(form);
  await page.locator('[data-form-slot]').fill(`${scanKind}-scan`);
  await page.locator('[data-action="open-form-review"]').click();
  await page.locator('[data-review-action="read"]').click();
  await page
    .locator('[data-form-profile]')
    .selectOption('qa-profile:forms-fixture');
  await page.locator('[data-action="plan-form"]').click();
  await page
    .locator('[data-assignment-publish-input="target"]')
    .fill('fixture-owner/linked-task');
  await page
    .locator('[data-assignment-publish-input="detected-source"]')
    .selectOption(source);
  const response = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/forms/assignment/sources' &&
      response.request().method() === 'POST'
  );
  await page.locator('[data-action="inspect-assignment-source"]').click();
  const inspection = await response;
  const review = page.locator('[data-assignment-image-review]');
  const draft = page.locator('[data-action="draft-assignment"]');
  const result = { status: inspection.status() };
  if (before) {
    result.code = (await inspection.text()).match(
      /assignment-source-unreadable/
    )?.[0];
    if (result.code !== 'assignment-source-unreadable') {
      throw new Error(JSON.stringify(result));
    }
    const error = page.locator('[data-assignment-publish-error]');
    await error.waitFor();
    await error.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/before.png` });
  } else {
    const image = review.locator('img');
    await image.waitFor();
    await review.locator('textarea').waitFor({ state: 'visible' });
    result.dimensions = await image.evaluate(async (element) => {
      await element.decode();
      return [element.naturalWidth, element.naturalHeight];
    });
    result.draftHeld = await draft.isDisabled();
    if (
      !inspection.ok() ||
      result.dimensions.join('x') !== (rotated ? '190x420' : '420x190') ||
      !result.draftHeld
    ) {
      throw new Error(JSON.stringify(result));
    }
    await image.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/review.png` });
    await review
      .locator('textarea')
      .fill(
        'Assess the warehouse inventory process. Include a weekly audit schedule and assign responsibility for incomplete records.'
      );
    await draft.click();
    const evidence = page.locator('[data-assignment-source-evidence]');
    const link = evidence.getByRole('link');
    result.provenance = await link.getAttribute('href');
    result.label = await link.textContent();
    if (
      result.provenance !== resolved ||
      !result.label.startsWith('Reviewed PDF scan transcription')
    ) {
      throw new Error(JSON.stringify(result));
    }
    await link.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/draft.png` });
  }
  result.width = await page.evaluate(() => [
    globalThis.innerWidth,
    document.documentElement.scrollWidth,
  ]);
  if (result.width[0] !== result.width[1]) {
    throw new Error(JSON.stringify(result));
  }
  await page.locator('[data-review-action="close"]').click();
  await page.locator('[data-form-review]').waitFor({ state: 'detached' });
  return result;
};

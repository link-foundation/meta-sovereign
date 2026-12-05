async (page) => {
  const fixture = new URL(page.url());
  const before = fixture.searchParams.has('before');
  const form = fixture.searchParams.get('fixture');
  const source = new URL('/scan-source-redirect', form).href;
  const resolved = new URL('/scan-instructions.pdf', form).href;
  const screenshots =
    '/tmp/gh-issue-solver-1796301623724/docs/screenshots/issue-56-assignment-mixed-pdf';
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
  await page.locator('[data-form-slot]').fill('mixed-pdf');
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
  const draft = page.locator('[data-action="draft-assignment"]');
  const result = { status: inspection.status() };
  if (before) {
    const error = page.locator('[data-assignment-publish-error]');
    result.code = (await inspection.text()).match(
      /assignment-source-unreadable/
    )?.[0];
    if (result.code !== 'assignment-source-unreadable') {
      throw new Error(JSON.stringify(result));
    }
    await error.waitFor();
    await error.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/before.png` });
  } else {
    const review = page.locator('[data-assignment-pdf-review]');
    const pages = review.locator('li');
    const scans = review.locator('textarea');
    await pages
      .nth(1)
      .getByText('Use the inventory figures from both scanned pages.')
      .waitFor();
    result.pages = await review.getByRole('heading').allTextContents();
    result.previews = await review.locator('img').evaluateAll(async (images) =>
      Promise.all(
        images.map(async (image) => {
          await image.decode();
          return image.naturalWidth > 0;
        })
      )
    );
    result.initialHold = await draft.isDisabled();
    await scans
      .nth(0)
      .fill(
        'Assess the warehouse inventory process. Include a weekly audit schedule and assign responsibility for incomplete records.'
      );
    result.partialHold = await draft.isDisabled();
    if (
      !inspection.ok() ||
      result.pages.join(',') !== 'Page 1,Page 2,Page 3' ||
      result.previews.length !== 2 ||
      result.previews.includes(false) ||
      !result.initialHold ||
      !result.partialHold
    ) {
      throw new Error(JSON.stringify(result));
    }
    await pages.nth(1).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/review.png` });
    await scans.nth(1).fill('Retain the audit records for ninety days.');
    await draft.click();
    const evidence = page.locator('[data-assignment-source-evidence] a');
    await evidence.waitFor();
    result.provenance = await evidence.getAttribute('href');
    result.label = await evidence.textContent();
    if (
      result.provenance !== resolved ||
      !result.label.startsWith('Reviewed PDF text and scan transcriptions')
    ) {
      throw new Error(JSON.stringify(result));
    }
    await evidence.scrollIntoViewIfNeeded();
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

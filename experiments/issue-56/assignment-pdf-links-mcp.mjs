async (page) => {
  const fixture = new URL(page.url());
  const before = fixture.searchParams.has('before');
  const form = fixture.searchParams.get('fixture');
  const source = new URL('/pdf-links-redirect', form).href;
  const resolved = new URL('/pdf-instructions-linked', form).href;
  const appendix = new URL('/graph-appendix', form).href;
  const screenshots = fixture.searchParams.get('screenshots');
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
  await page.locator('[data-form-slot]').fill('pdf-links');
  await page.locator('[data-action="open-form-review"]').click();
  await page.locator('[data-review-action="read"]').click();
  await page
    .locator('[data-form-profile]')
    .selectOption('qa-profile:forms-fixture');
  await page.locator('[data-action="plan-form"]').click();
  const publisher = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  await publisher
    .locator('[data-assignment-publish-input="target"]')
    .fill('fixture-owner/pdf-review');
  await publisher
    .locator('[data-assignment-publish-input="detected-source"]')
    .selectOption(source);
  const inspect = async (control) => {
    const pending = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/forms/assignment/sources' &&
        response.request().method() === 'POST'
    );
    await control.click();
    const response = await pending;
    if (!response.ok()) {
      throw new Error(await response.text());
    }
    return response.status();
  };
  const status = await inspect(
    publisher.locator('[data-action="inspect-assignment-source"]')
  );
  const offered = publisher.locator('[data-assignment-instruction-link]');
  const choice = publisher.locator(
    `[data-assignment-instruction-link="${appendix}"]`
  );
  let evidence = [];
  if (before) {
    const noLinks = publisher.getByText(
      'No further instruction links were found.'
    );
    await noLinks.waitFor();
    if (await offered.count()) {
      throw new Error('Unexpected link choice');
    }
    await noLinks.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/before.png` });
  } else {
    await choice.waitFor();
    const links = await offered.evaluateAll((items) =>
      items.map((item) => item.dataset.assignmentInstructionLink)
    );
    if (links.join() !== appendix) {
      throw new Error(JSON.stringify(links));
    }
    await choice.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/review.png` });
    await inspect(choice);
    await publisher
      .locator('[data-assignment-selected-instructions]')
      .getByText('Instructions used: Audit appendix', { exact: true })
      .waitFor();
    await publisher.locator('[data-action="draft-assignment"]').click();
    const sources = publisher.locator('[data-assignment-source-evidence] a');
    await sources.nth(1).waitFor();
    evidence = await sources.evaluateAll((items) =>
      items.map(({ href }) => href)
    );
    if (evidence.join() !== [resolved, appendix].join()) {
      throw new Error(JSON.stringify(evidence));
    }
    await sources.nth(1).scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/draft.png` });
  }
  const width = await page.evaluate(() => [
    globalThis.innerWidth,
    globalThis.document.documentElement.scrollWidth,
  ]);
  if (width[0] !== width[1]) {
    throw new Error(JSON.stringify(width));
  }
  await page.locator('[data-review-action="close"]').click();
  await page.locator('[data-form-review]').waitFor({ state: 'detached' });
  return { before, status, evidence, width };
};

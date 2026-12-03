async (page) => {
  const location = new URL(page.url());
  const form = location.searchParams.get('fixture');
  const root = new URL('/graph-root', form).href;
  const appendix = new URL('/graph-appendix', form).href;
  const detail = new URL('/graph-detail', form).href;
  const requests = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (path.startsWith('/api/forms/assignment/')) {
      requests.push([path.split('/').at(-1), response.status()]);
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      '{"off":true,"v":5}'
    );
  });
  await page.goto(`${location.origin}/#/forms`);
  const publisher = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  const open = async () => {
    await page.locator('[data-form-url]').fill(form);
    await page.locator('[data-form-slot]').fill('source-graph-mcp');
    await page.locator('[data-action="open-form-review"]').click();
    await page.locator('[data-review-action="read"]').click();
    await page
      .locator('[data-form-profile]')
      .selectOption('qa-profile:forms-fixture');
    await page.locator('[data-action="plan-form"]').click();
    await publisher.waitFor();
  };
  const close = async () => {
    await page.locator('[data-review-action="close"]').click();
    await page.locator('[data-form-review]').waitFor({ state: 'detached' });
  };
  await open();
  await publisher
    .locator('[data-assignment-publish-input="target"]')
    .fill('fixture-owner/graph-review');
  await publisher
    .locator('[data-assignment-publish-input="detected-source"]')
    .selectOption(root);
  await publisher.locator('[data-action="inspect-assignment-source"]').click();
  await publisher
    .locator(`[data-assignment-instruction-link="${appendix}"]`)
    .click();
  await publisher
    .locator(`[data-assignment-instruction-link="${detail}"]`)
    .click();
  await publisher
    .locator('[data-assignment-selected-instructions] li')
    .nth(1)
    .waitFor();
  await publisher.locator('[data-action="draft-assignment"]').click();
  const sources = publisher.locator('[data-assignment-source-evidence] a');
  await sources.nth(2).waitFor();
  const evidence = await sources.evaluateAll((links) =>
    links.map(({ href }) => href)
  );
  const width = await page.evaluate(() => ({
    viewport: globalThis.innerWidth,
    content: globalThis.document.documentElement.scrollWidth,
  }));
  await close();
  await open();
  await publisher.locator('[data-action="restore-assignment"]').click();
  await sources.nth(2).waitFor();
  const restored = await sources.evaluateAll((links) =>
    links.map(({ href }) => href)
  );
  await close();
  const result = { evidence, restored, requests, errors, width };
  if (
    evidence.join() !== [root, appendix, detail].join() ||
    restored.join() !== evidence.join() ||
    requests.map(([action]) => action).join() !==
      'sources,sources,sources,draft,restore' ||
    requests.some(([, status]) => status !== 200) ||
    errors.length ||
    width.content > width.viewport
  ) {
    throw new Error(JSON.stringify(result));
  }
  return result;
};

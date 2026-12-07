async (page) => {
  const setup = new URL(page.url());
  const control = setup.searchParams.get('control');
  if (!control || new URL(control).hostname !== '127.0.0.1') {
    throw new Error('The owned native fixture is required');
  }
  const stats = async () => (await page.request.get(control)).json();
  const { source } = await stats();
  const url = `${setup.origin}/#/cv`;
  const errors = [];
  const open = async (client) => {
    client.on('pageerror', (error) => errors.push(error.message));
    await client.setViewportSize({ width: 390, height: 1100 });
    await client.addInitScript(() => {
      globalThis.localStorage.setItem('metaSovereignLocale', 'en');
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        '{"off":true,"v":5}'
      );
    });
    await client.goto(url);
  };
  await open(page);
  const maintenance = page.locator(
    '[data-cv-prepare-change="en:jobs.0.description"]'
  );
  const hold = page.locator('[data-cv-prepare-queue-held]');
  const row = page.locator('[data-cv-workplace-queue-item]').first();
  await page
    .locator('[data-cv-prepare-record="en:jobs.0.description"]')
    .fill('123');
  const other = await page.context().browser().newContext();
  try {
    const reviewer = await other.newPage();
    await open(reviewer);
    const panel = reviewer.locator('[data-cv-workplace-review]');
    const action = (name) =>
      panel.locator(`[data-cv-workplace-action="${name}"]`);
    await panel.locator('[data-cv-workplace-export]').selectOption(source);
    await action('loadSource').click();
    await panel.locator('[data-cv-workplace-record]').fill('123');
    await panel
      .locator('[data-cv-workplace-field="position"]')
      .fill('Reviewed workplace queue role');
    await action('propose').click();
    await action('approve').click();
    await action('queueAdd').click();
    await panel.locator('[data-cv-workplace-queue-item]').waitFor();
    if (!(await maintenance.isEnabled())) {
      throw new Error('The first client must start with an older queue view');
    }
    const admission = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        new URL(response.url()).pathname === '/api/vacancies/cv-prepare'
    );
    await maintenance.click();
    const refusal = await admission;
    await hold.waitFor();
    const requestCleared = await page.evaluate(
      () =>
        !globalThis.localStorage.getItem('meta-sovereign:cv-preparation:jobs')
    );
    if (
      refusal.status() !== 409 ||
      !requestCleared ||
      !(await maintenance.isDisabled()) ||
      (await stats()).saves !== 0
    ) {
      throw new Error('Maintenance refusal must preserve the native draft');
    }
    await row.locator('[data-cv-workplace-action="queuePrepare"]').click();
    const saved = page.locator(
      '[data-cv-workplace-review] [data-cv-preparation-state="saved"]'
    );
    await page
      .locator(
        '[data-cv-workplace-review] [data-cv-preparation-state="awaiting-save"]'
      )
      .waitFor();
    const owner = await page.request.post(`${control}/owner-save`);
    if (!owner.ok()) {
      throw new Error('Synthetic native Save failed');
    }
    await saved.waitFor();
    await hold.waitFor({ state: 'detached' });
    await page.reload();
    await saved.waitFor();
    const final = await stats();
    if (final.saves !== 1 || final.snapshots.length !== 2 || errors.length) {
      throw new Error(JSON.stringify({ final, errors }));
    }
    return {
      status: refusal.status(),
      requestCleared,
      holdReleased: (await hold.count()) === 0,
      saves: final.saves,
      exports: final.snapshots.length,
      width: await page.evaluate(() => globalThis.innerWidth),
      errors,
    };
  } finally {
    await other.close();
  }
};

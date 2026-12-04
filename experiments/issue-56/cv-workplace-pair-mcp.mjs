async (page) => {
  const setup = new URL(page.url());
  const control = setup.searchParams.get('control');
  if (!control || new URL(control).hostname !== '127.0.0.1') {
    throw new Error('The owned native fixture is required');
  }
  const stats = async () => (await page.request.get(control)).json();
  const { source, counterpartSource } = await stats();
  if (!counterpartSource) {
    throw new Error('Start the paired workplace fixture');
  }
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 1100 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      '{"off":true,"v":5}'
    );
  });
  await page.goto(`${setup.origin}/#/cv`);
  const panel = page.locator('[data-cv-workplace-review]');
  const action = (name) => `[data-cv-workplace-action="${name}"]`;
  const review = async ({ identity, recordId, position }) => {
    await panel.locator('[data-cv-workplace-export]').selectOption(identity);
    await panel.locator(action('loadSource')).click();
    await panel.locator('[data-cv-workplace-record]').fill(recordId);
    await panel.locator('[data-cv-workplace-field="position"]').fill(position);
    await panel.locator(action('propose')).click();
    await panel.locator(action('approve')).click();
  };
  await review({
    identity: counterpartSource,
    recordId: '456',
    position: 'Ведущий инженер',
  });
  await panel.locator(action('queuePairSelect')).click();
  await review({
    identity: source,
    recordId: '123',
    position: 'Lead engineer',
  });
  await panel.locator(action('queuePairAdd')).click();
  const rows = panel.locator('[data-cv-workplace-queue-item]');
  const english = rows.first();
  const russian = rows.nth(1);
  const saved = page.locator('[data-cv-workplace-queue-state="saved"]');
  const awaiting = panel.locator('[data-cv-preparation-state="awaiting-save"]');
  const prepare = action('queuePrepare');
  const save = async (row) => {
    await row.locator(prepare).click();
    await awaiting.waitFor();
    if (!(await page.request.post(`${control}/owner-save`)).ok()) {
      throw new Error('Synthetic native Save failed');
    }
    await row.and(saved).waitFor();
  };
  await russian.waitFor();
  if (
    !(await english.innerText()).includes('· EN · 123') ||
    !(await russian.innerText()).includes('· RU · 456') ||
    (await russian.locator(prepare).count()) !== 0 ||
    (await stats()).saves !== 0
  ) {
    throw new Error('The Russian row must wait for the English owner Save');
  }
  await panel.locator('[data-cv-workplace-queue-editor]').check();
  await save(english);
  await page.reload();
  await russian.locator(prepare).waitFor();
  const first = await stats();
  if (first.saves !== 1 || first.dedicatedOpened !== 1) {
    throw new Error(
      'Only the English owner Save should exist before Russian preparation'
    );
  }
  await save(russian);
  await page.reload();
  await english.and(saved).waitFor();
  await russian.and(saved).waitFor();
  const { saves, snapshots, attached, dedicatedOpened } = await stats();
  if (
    saves !== 2 ||
    dedicatedOpened !== 1 ||
    snapshots.length !== 2 ||
    snapshots.find(({ hash }) => counterpartSource.endsWith(`:${hash}`))
      ?.workplace?.recordId !== '456' ||
    errors.length
  ) {
    throw new Error(JSON.stringify({ saves, snapshots, errors }));
  }
  return {
    saves,
    exports: snapshots.length,
    attached,
    dedicatedOpened,
    width: 390,
    errors,
  };
};

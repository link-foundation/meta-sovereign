async (page, { base, control, fullNavigation = false }) => {
  const check = (condition, message) => {
    if (!condition) {
      throw new Error(message);
    }
  };
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      '{"off":true,"v":5}'
    );
  });
  await page.goto(`${base}/#/cv`);
  const panel = page.locator('[data-cv-save-watch]');
  const state = (name) =>
    panel.locator(`[data-cv-watch-state="${name}"]`).waitFor();
  const action = (name) =>
    panel.locator(`[data-cv-watch-action="${name}"]`).click();
  const fixture = async (path = '/', method = 'GET') => {
    const response = await page.request.fetch(`${control}${path}`, { method });
    check(response.ok(), 'Owned provider fixture failed');
    return response.json();
  };
  await state('none');
  await action('start');
  await state('watching');
  const initial = await fixture();
  check(
    initial.ownerSaves === 0 && initial.lists === 0 && initial.exports === 0,
    'Watcher acted before the fixture Add'
  );
  const before = await fixture('/add', 'POST');
  check(before.exports === 2, 'Expected one pre-Save export per CV');
  await fixture('/save', 'POST');
  await state('saved');
  const receipt = await fixture();
  check(
    receipt.ownerSaves === 1 &&
      receipt.lists === 0 &&
      receipt.records === 1 &&
      receipt.exports === 4 &&
      receipt.snapshots[0].workplace.recordId === '987' &&
      receipt.snapshots[1].workplace.checked === false,
    'Expected one exact new record and fresh pre- and post-Save exports'
  );
  await page.reload();
  await state('saved');
  const reloaded = await fixture();
  check(
    JSON.stringify(reloaded.snapshots) === JSON.stringify(receipt.snapshots) &&
      reloaded.exports === receipt.exports &&
      reloaded.ownerSaves === 1,
    'Reload changed the snapshot or replayed provider work'
  );
  const fits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth
  );
  check(fits, 'Phone viewport has horizontal overflow');
  await panel.locator('[data-cv-watch-state="saved"]').scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `docs/screenshots/issue-56-cv-workplace-${fullNavigation ? 'navigation' : 'hydrated'}/mcp-phone.png`,
  });
  await action('stop');
  await state('stopped');
  const stopped = await fixture();
  check(
    stopped.attachments === 1 &&
      stopped.detached === 1 &&
      !errors.length &&
      !stopped.errors.length,
    'Fixture resources or page errors remain'
  );
  if (fullNavigation) {
    check(stopped.newDocuments === 2, 'Expected exactly two owner navigations');
  }
  return {
    ownerSaves: stopped.ownerSaves,
    authenticatedProvider: stopped.authenticatedProvider,
    recordId: receipt.snapshots[0].workplace.recordId,
    exactRecordReads: stopped.records,
    exports: stopped.exports,
    detached: stopped.detached,
    phoneFits: fits,
    reloadRecovered: true,
    errors,
    ...(fullNavigation && { newDocuments: stopped.newDocuments }),
  };
};

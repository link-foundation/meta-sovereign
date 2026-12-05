async (page) => {
  const origin = new URL(page.url()).origin;
  const settings = `${origin}/#settings`;
  await page.context().addInitScript((fixtureOrigin) => {
    if (globalThis.location.origin !== fixtureOrigin) {
      return;
    }
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
    const fetch = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init) => {
      if (
        typeof input === 'string' &&
        new URL(input, fixtureOrigin).origin !== fixtureOrigin
      ) {
        return Promise.resolve(new globalThis.Response(null, { status: 503 }));
      }
      return fetch(input, init);
    };
  }, origin);
  const isSync = (socket) => new URL(socket.url()).pathname === '/rtc';
  const socket = (tab, stage) =>
    tab
      .waitForEvent('websocket', { predicate: isSync, timeout: 20000 })
      .catch((error) => {
        throw new Error(stage, { cause: error });
      });
  const preference = (tab) => tab.locator('[data-action="browser-peer-sync"]');
  await page.setViewportSize({ width: 1150, height: 850 });
  const firstPeer = socket(page, 'Open first browser sync session');
  await page.reload();
  const first = await firstPeer;
  await page.locator('.connection-settings').waitFor();
  const second = await page.context().newPage();
  try {
    const secondPeer = socket(second, 'Open second browser sync session');
    await second.goto(settings);
    const peers = [first, await secondPeer];
    await second.locator('.connection-settings').waitFor();
    const closed = Promise.all(
      peers.map((peer) => peer.waitForEvent('close', { timeout: 10000 }))
    );
    await preference(page).uncheck();
    await closed;
    if (await preference(second).isChecked()) {
      throw new Error('Second tab did not adopt the saved setting');
    }

    await page.evaluate(() =>
      globalThis.__msApi.put({
        id: 'l:peer-placement-fixture',
        body: 'This device keeps its record',
      })
    );
    let disabledSignaling = 0;
    const recordDisabledSocket = (opened) => {
      disabledSignaling += Number(isSync(opened));
    };
    page.on('websocket', recordDisabledSocket);
    const http = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/browser/policies' &&
        response.request().method() === 'GET',
      { timeout: 10000 }
    );
    await page.reload();
    const serverRead = (await http).ok();
    const record = await page.evaluate(() =>
      globalThis.__msApi.get('l:peer-placement-fixture')
    );
    if (
      !serverRead ||
      disabledSignaling ||
      (await preference(page).isChecked()) ||
      record?.body !== 'This device keeps its record'
    ) {
      throw new Error('Connect-only mode did not survive the reload');
    }
    const card = page.locator('.connection-settings');
    await card.screenshot({
      path: 'docs/screenshots/issue-56-browser-peer-sync/after.png',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await card.evaluate((element) =>
      element.scrollIntoView({ block: 'center' })
    );
    await card.screenshot({
      path: 'docs/screenshots/issue-56-browser-peer-sync/mobile.png',
    });
    page.off('websocket', recordDisabledSocket);
    if (disabledSignaling) {
      throw new Error('Browser signaling restarted while still disabled');
    }
    const reopened = Promise.all([
      socket(page, 'Reopen first browser sync session'),
      socket(second, 'Reopen second browser sync session'),
    ]);
    await preference(page).check();
    await reopened;
    return {
      sessionsClosed: peers.length,
      disabledSignaling,
      serverRead,
      localRecordRetained: true,
      sessionsReopened: 2,
    };
  } finally {
    await second.close();
  }
};

export default async (page, { local, remote, control, phase, screenshots }) => {
  await page.context().addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
    globalThis.localStorage.setItem(
      'metaSovereignBrowserPeerSyncDisabled',
      'true'
    );
  });
  let simulateUnavailable = false;
  let checks = 0;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== local && url.origin !== remote) {
      return route.abort();
    }
    if (
      url.pathname === '/api/status' &&
      url.searchParams.get('sync') === '1'
    ) {
      checks += 1;
      if (simulateUnavailable) {
        return route.abort();
      }
    }
    return route.continue();
  });

  const card = page.locator('.connection-settings');
  const state = card.locator('[data-server-replication]');
  const waitForState = (status) =>
    card.locator(`[data-server-replication="${status}"]`).waitFor();
  const screenshot = (name) =>
    card.screenshot({ path: `${screenshots}/${name}.png` });
  const settings = (origin) => page.goto(`${origin}/#/settings`);
  if (phase === 'before') {
    await settings(local);
    await card.waitFor();
    if (await state.count()) {
      throw new Error(
        'The previous interface unexpectedly showed the connection'
      );
    }
    await screenshot('before');
    return { previousInterfaceHadStatus: false };
  }

  const [response] = await Promise.all([
    page.waitForResponse(
      (result) => result.url() === `${remote}/api/status?sync=1`
    ),
    settings(remote),
  ]);
  if (!response.ok()) {
    throw new Error('The unconfigured server status request failed');
  }
  const unconfigured = await page.evaluate(() =>
    globalThis.__msApi.replicationStatus()
  );
  if (!unconfigured || 'syncPeer' in unconfigured || (await state.count())) {
    throw new Error('The unconfigured server showed a peer status');
  }
  await settings(local);
  await waitForState('connected');
  await screenshot('connected');

  if ((await page.request.post(`${control}/disconnect`)).status() !== 204) {
    throw new Error('Could not shut down the fixture peer');
  }
  await waitForState('waiting');
  await screenshot('waiting');

  simulateUnavailable = true;
  await waitForState('unavailable');
  const [width, scrollWidth] = await page.evaluate(() => [
    globalThis.innerWidth,
    globalThis.document.documentElement.scrollWidth,
  ]);
  if (scrollWidth > width) {
    throw new Error('Connection settings overflow the narrow viewport');
  }
  return {
    unconfigured: true,
    connected: true,
    waiting: true,
    unavailable: true,
    checks,
    width,
    scrollWidth,
  };
};

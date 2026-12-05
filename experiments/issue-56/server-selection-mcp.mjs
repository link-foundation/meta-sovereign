export default async (page, { local, selected, screenshots }) => {
  await page.context().addInitScript((origin) => {
    if (globalThis.location.origin !== origin) {
      return;
    }
    const storage = globalThis.localStorage;
    storage.setItem('metaSovereignLocale', 'en');
    storage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
    storage.setItem('metaSovereignBrowserPeerSyncDisabled', 'true');
  }, local);

  const probes = [];
  let unavailable = false;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/status' && url.searchParams.has('probe')) {
      probes.push(url.origin);
    }
    const allowed =
      url.origin === local || (url.origin === selected && !unavailable);
    return allowed ? route.continue() : route.abort();
  });

  const showSettings = () => page.goto(`${local}/#/settings`);
  const settings = page.locator('.connection-settings');
  const useServer = settings.getByRole('button', { name: 'Use this server' });
  const reset = settings.getByRole('button', {
    name: 'Restore automatic discovery',
  });
  const address = settings.getByRole('textbox', { name: 'Server address' });
  const verifyOrigin = async (origin) => {
    await page.waitForFunction(
      () => typeof globalThis.__msApi?.serverOrigin === 'function'
    );
    const actual = await page.evaluate(() => globalThis.__msApi.serverOrigin());
    if ((actual ?? null) !== origin) {
      throw new Error(`Expected server ${origin}, got ${actual}`);
    }
  };
  const screenshot = async (label) => {
    await useServer.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${screenshots}/${label}.png` });
  };

  await showSettings();
  await verifyOrigin(local);
  await address.fill(selected);
  await Promise.all([page.waitForEvent('load'), useServer.click()]);
  await verifyOrigin(selected);
  await reset.waitFor();
  await screenshot('selected');

  probes.length = 0;
  unavailable = true;
  await page.reload();
  await verifyOrigin(null);
  if (!probes.includes(selected) || probes.includes(local)) {
    throw new Error(
      `The offline selection probed an unselected origin: ${probes.join(', ')}`
    );
  }
  await screenshot('unavailable');

  await Promise.all([page.waitForEvent('load'), reset.click()]);
  await verifyOrigin(local);
  await reset.waitFor({ state: 'detached' });
  if (await address.inputValue()) {
    throw new Error('The saved selection survived restoration');
  }
  await screenshot('automatic');

  const [width, scrollWidth] = await page.evaluate(() => [
    globalThis.innerWidth,
    globalThis.document.documentElement.scrollWidth,
  ]);
  if (scrollWidth > width) {
    throw new Error('The connection settings overflow the narrow viewport');
  }
  return { selected, stayedOffline: true, restored: local, width, scrollWidth };
};

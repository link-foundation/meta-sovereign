const routeNearbyFixture = (
  context,
  { local, backend, advertised, before, baselineBundle, seen }
) =>
  context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === local) {
      return before && url.pathname === '/app.min.js'
        ? route.fulfill({
            path: baselineBundle,
            contentType: 'text/javascript',
          })
        : route.continue();
    }
    if (url.origin !== advertised || url.pathname === '/api/events') {
      return route.abort();
    }
    seen.push(url.pathname);
    const response = await route.fetch({
      url: `${backend}${url.pathname}${url.search}`,
    });
    return route.fulfill({ response });
  });

export default async (
  page,
  { local, backend, baselineBundle, screenshots }
) => {
  const advertised = 'https://desk.local:8843';
  const browser = page.context().browser();
  const runPhone = async (before) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
    });
    const seen = [];
    try {
      await context.addInitScript(
        ({ origin, candidate }) => {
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
          globalThis.__nearbyCalls = 0;
          globalThis.Capacitor = {
            Plugins: {
              MetaSovereignNearbyServers: {
                browse: async () => {
                  globalThis.__nearbyCalls += 1;
                  if (globalThis.__nearbyCalls === 2) {
                    throw new Error('Local network permission denied');
                  }
                  if (globalThis.__nearbyCalls === 3) {
                    return { origins: [] };
                  }
                  return { origins: [candidate, 'https://invalid.example'] };
                },
              },
            },
          };
        },
        { origin: local, candidate: advertised }
      );
      await routeNearbyFixture(context, {
        local,
        backend,
        advertised,
        before,
        baselineBundle,
        seen,
      });

      const tab = await context.newPage();
      tab.setDefaultTimeout(12000);
      await tab.goto(`${local}/#/settings`);
      const settings = tab.locator('.connection-settings');
      const address = settings.getByRole('textbox', { name: 'Server address' });
      const search = settings.getByRole('button', {
        name: 'Find nearby servers',
      });
      const apply = settings.getByRole('button', { name: 'Use this server' });
      await address.waitFor();
      if (before) {
        if (await search.count()) {
          throw new Error(
            'Nearby search unexpectedly appeared in the baseline'
          );
        }
        await address.scrollIntoViewIfNeeded();
        await tab.screenshot({ path: `${screenshots}/before.png` });
        return;
      }

      if (await tab.evaluate(() => globalThis.__nearbyCalls)) {
        throw new Error('Search started automatically');
      }
      await search.click();
      const result = settings.getByRole('button', {
        name: advertised,
        exact: true,
      });
      await result.waitFor();
      if (await settings.getByText('https://invalid.example').count()) {
        throw new Error(
          'A public address made it through the local result filter'
        );
      }
      await result.scrollIntoViewIfNeeded();
      await tab.screenshot({ path: `${screenshots}/results.png` });
      await result.click();
      if ((await address.inputValue()) !== advertised || seen.length) {
        throw new Error(
          'Choosing a result did not wait for explicit application'
        );
      }
      const saved = await tab.evaluate(() =>
        globalThis.localStorage.getItem('metaServer')
      );
      if (saved) {
        throw new Error('Choosing a result saved it before applying');
      }
      await search.click();
      await settings.getByText(/Nearby search is unavailable/).waitFor();
      await tab.screenshot({ path: `${screenshots}/permission-error.png` });
      await search.click();
      await settings.getByText('No nearby servers found.').waitFor();
      await Promise.all([tab.waitForEvent('load'), apply.click()]);
      await settings
        .getByRole('button', { name: 'Restore automatic discovery' })
        .waitFor();
      await tab.waitForFunction(
        () => typeof globalThis.__msApi?.serverOrigin === 'function'
      );
      const attached = await tab.evaluate(() =>
        globalThis.__msApi.serverOrigin()
      );
      const [width, scrollWidth] = await tab.evaluate(() => [
        globalThis.innerWidth,
        globalThis.document.documentElement.scrollWidth,
      ]);
      if (
        attached !== advertised ||
        !seen.includes('/api/status') ||
        scrollWidth > width
      ) {
        throw new Error(
          `Unexpected connection or layout ${JSON.stringify({ attached, seen, width, scrollWidth })}`
        );
      }
      await address.scrollIntoViewIfNeeded();
      await tab.screenshot({ path: `${screenshots}/applied.png` });
      return {
        attached,
        sawPermissionError: true,
        sawEmpty: true,
        probeOnlyAfterApply: true,
        width,
        scrollWidth,
      };
    } finally {
      await context.close();
    }
  };
  await runPhone(true);
  return runPhone(false);
};

async (page, phase) => {
  const origin = 'http://localhost:48326';
  const server = 'https://test-host.local:8787';
  const assets = new Set([
    'index.html',
    'app.css',
    'app.min.js',
    'discovery-shell.js',
    'pattern-worker.js',
    'patterns-wasm.js',
    'pattern-matcher.wasm',
  ]);
  await page.context().addInitScript(
    ({ origin, server }) => {
      if (globalThis.location.origin === origin) {
        globalThis.Capacitor = {
          isNativePlatform: () => true,
          getPlatform: () => 'ios',
          Plugins: {
            MetaSovereignNearbyServers: {
              browse: async () => ({ origins: [server] }),
            },
          },
        };
        globalThis.localStorage.setItem('metaSovereignLocale', 'en');
        globalThis.localStorage.setItem(
          'metaSovereignTutorial',
          JSON.stringify({ off: true, v: 5 })
        );
      }
    },
    { origin, server }
  );
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const asset = url.pathname.slice(1) || 'index.html';
    return url.origin === origin && assets.has(asset)
      ? route.fulfill({ path: `js/src/web/${asset}` })
      : route.abort();
  });
  await page.setViewportSize({ width: 402, height: 874 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto(origin);
  const banner = page.locator('.web-mode-banner[data-runtime="capacitor"]');
  await banner.waitFor();
  const commandCount = await banner.locator('pre').count();
  if (commandCount !== (phase === 'before' ? 2 : 0)) {
    throw new Error(
      `Unexpected mobile terminal command count: ${commandCount}`
    );
  }
  await banner.screenshot({
    path: `docs/screenshots/issue-56-native-device-export/mobile-offline-banner-${phase}.png`,
  });
  if (phase === 'after') {
    await banner.getByRole('button', { name: 'Find nearby servers' }).click();
    await banner.getByRole('button', { name: server, exact: true }).click();
    const input = banner.getByRole('textbox', { name: 'Server address' });
    if ((await input.inputValue()) !== server) {
      throw new Error('The nearby server did not fill the address field');
    }
  }
  return { commandCount, nearbyAddressSelected: phase === 'after' };
};

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

const profile = await mkdtemp(join(tmpdir(), 'meta-sovereign-webview-'));
const chrome = spawn(
  chromium.executablePath(),
  [
    '--headless',
    '--no-sandbox',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
  ],
  { stdio: 'ignore' }
);
const closed = once(chrome, 'exit');
let browser;
let probe;
let probeDone;
const releaseBundle = Promise.withResolvers();
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.css', ['app.css', 'text/css']],
  ['/app.min.js', ['app.min.js', 'text/javascript']],
  ['/discovery-shell.js', ['discovery-shell.js', 'text/javascript']],
]);

const awaitDebugPort = async () => {
  for (let trial = 0; trial < 60; trial += 1) {
    const portFile = await readFile(
      join(profile, 'DevToolsActivePort'),
      'utf8'
    ).catch(() => '');
    if (portFile) {
      return portFile.split('\n')[0];
    }
    await delay(100);
  }
  throw new Error('Chromium did not open the debug port');
};

try {
  const port = await awaitDebugPort();
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const [context] = browser.contexts();
  const page = await context.newPage();
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    globalThis.Capacitor = {};
  });
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const asset =
      url.origin === 'https://localhost' && assets.get(url.pathname);
    if (!asset) {
      return route.abort('connectionrefused');
    }
    if (url.pathname === '/app.min.js') {
      await releaseBundle.promise;
    }
    return route.fulfill({
      path: resolve('js/src/web', asset[0]),
      contentType: asset[1],
    });
  });
  await Promise.all([
    page.waitForRequest('https://localhost/app.min.js', { timeout: 10_000 }),
    page.goto('https://localhost/', { waitUntil: 'commit', timeout: 10_000 }),
  ]);
  probe = spawn(
    process.execPath,
    ['js/scripts/android-webview-ready.mjs', port],
    { stdio: 'inherit' }
  );
  probeDone = once(probe, 'exit');

  // The original two-second delay would capture the static page here.
  await delay(2100);
  assert.equal(await page.locator('#app > header > nav').count(), 1);
  assert.equal(probe.exitCode, null, 'The smoke check must wait for hydration');
  await page.screenshot({ path: join(process.argv[2], 'static-shell.png') });

  releaseBundle.resolve();
  const [code] = await probeDone;
  assert.equal(code, 0);
  await page.locator('.web-mode-banner[data-runtime=capacitor]').waitFor();
  await page.screenshot({
    path: join(process.argv[2], 'offline-controls.png'),
  });
} finally {
  releaseBundle.resolve();
  if (probe && probe.exitCode === null) {
    probe.kill();
    await probeDone;
  }
  await browser?.close();
  chrome.kill();
  await closed;
  await rm(profile, { recursive: true, force: true });
}

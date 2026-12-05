// R-AA2: real UI, isolated server/store, no provider credentials or launches.
// Run in existing browser CI: RUN_BROWSER_E2E=1 npm run test:e2e:browser-preferences
import { createMemoryStore } from '../src/storage/universal.js';
import { assert, fulfil, openChatApp } from './helpers/e2e-chat.mjs';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { DISCOVERY_PATH } from '../src/web/discovery-constants.js';

const policyResponse = (page, method) =>
  page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/browser/policies' &&
      response.request().method() === method
  );

const assertRepresentation = async (response, type) => {
  assert(response.ok(), `${type} request succeeded (${response.status()})`);
  assert(
    response.request().headers().accept === type,
    `request asks for ${type}`
  );
  const contentType = response.headers()['content-type'];
  assert(contentType.split(';', 1)[0] === type, `reply uses ${type}`);
  return decodeWire(await response.body(), contentType);
};

const openSettings = async (page, base, search = '') => {
  await page.goto(`${base}/${search}#settings`);
  const off = page.getByRole('button', {
    name: 'Turn off tutorial',
    exact: true,
  });
  if (await off.isVisible()) {
    await off.click();
  }
  const nav = page.locator('button[data-view="settings"]');
  if (await nav.isVisible()) {
    await nav.click();
  }
};

const captureTransport = async (page, panel, phase) => {
  if (process.env.LINO_HTTP_SCREENSHOTS !== phase) {
    return;
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await panel.screenshot({
    path: `docs/screenshots/issue-56-http-encoding-${phase}-mobile.png`,
  });
};

const verifyLinoPreference = async ({ page, base }) => {
  const initial = policyResponse(page, 'GET');
  await openSettings(page, base, '?http-encoding-check=1');
  await assertRepresentation(await initial, LINO_TEXT);
  const diagnostics = page.locator('.diagnostics-settings');
  await captureTransport(page, diagnostics, 'before');
  const selector = diagnostics.locator('[data-action="http-lino-encoding"]');
  assert((await selector.count()) === 1, 'settings offer both Lino encodings');
  await selector.selectOption('binary');

  const policy = page.locator('.browser-settings');
  await policy.locator('[data-action="browser-mode"]').selectOption('headless');
  const saved = policyResponse(page, 'POST');
  await policy.locator('[data-action="browser-save"]').click();
  const savedResponse = await saved;
  const ack = await assertRepresentation(savedResponse, LINO_BINARY);
  const write = savedResponse.request();
  assert(
    write.headers()['content-type'] === LINO_BINARY,
    'binary mutation body'
  );
  assert(
    decodeWire(write.postDataBuffer(), LINO_BINARY).headless === true &&
      ack.policy?.headless === true,
    'binary policy mutation round-trips'
  );
  await policy.locator('[data-browser-status="saved"]').waitFor();

  const reload = policyResponse(page, 'GET');
  const discovery = page.waitForResponse(
    (response) => response.url() === `${base}${DISCOVERY_PATH}`
  );
  await page.reload();
  await assertRepresentation(await discovery, LINO_BINARY);
  await assertRepresentation(await reload, LINO_BINARY);
  assert((await selector.inputValue()) === 'binary', 'binary survives reload');
  assert(
    (await policy.locator('[data-action="browser-mode"]').inputValue()) ===
      'headless',
    'binary write persists on the server'
  );
  await captureTransport(page, diagnostics, 'after');
  await verifyArchiveUpload(page, LINO_BINARY);

  await selector.selectOption('text');
  const restored = policyResponse(page, 'GET');
  await page.reload();
  await assertRepresentation(await restored, LINO_TEXT);
  assert(
    (await selector.inputValue()) === 'text',
    'text opt-in survives reload'
  );
};

const { page, base, until, finish } = await openChatApp('browser-preferences', {
  store: createMemoryStore(),
  serverOptions: { enableSync: true },
});

const verifyBrowserPeerSync = async () => {
  const sockets = [];
  const recordSocket = (socket) => {
    if (new URL(socket.url()).pathname === '/rtc') {
      sockets.push(socket);
    }
  };
  page.on('websocket', recordSocket);
  try {
    await openSettings(page, base);
    const sync = page.locator('[data-action="browser-peer-sync"]');
    await sync.waitFor({ timeout: 5000 });
    await until(() => sockets.length === 1, 'initial browser peer signaling');
    assert(await sync.isChecked(), 'existing sync remains enabled by default');
    await sync.uncheck();
    await until(() => sockets[0].isClosed(), 'browser peer signaling closed');

    const serverRead = policyResponse(page, 'GET');
    await page.reload();
    await assertRepresentation(await serverRead, LINO_TEXT);
    assert(
      !(await sync.isChecked()),
      'browser peer sync stays off after reload'
    );
    assert(sockets.length === 1, 'server reads open no signaling connection');

    await sync.check();
    await until(
      () => sockets.length === 2,
      'browser peer signaling re-enabled'
    );
    console.log(
      '[browser-peer-sync] closed, persisted, read server and reopened'
    );
  } finally {
    page.off('websocket', recordSocket);
  }
};

const verifyBrowserPolicies = async () => {
  await openSettings(page, base);
  const panel = page.locator('.browser-settings');
  await panel.waitFor();
  const scope = panel.locator('[data-action="browser-scope"]');
  const mode = panel.locator('[data-action="browser-mode"]');
  const save = panel.locator('[data-action="browser-save"]');
  const saved = () => panel.locator('[data-browser-status="saved"]').waitFor();
  await scope.selectOption('case');
  await panel.locator('[data-action="browser-case"]').selectOption('cv');
  await mode.selectOption('headless');
  await save.click();
  await saved();
  await page.reload();
  await scope.selectOption('case');
  await panel.locator('[data-action="browser-case"]').selectOption('cv');
  assert((await mode.inputValue()) === 'headless', 'workflow survives reload');
  await scope.selectOption('slot');
  await panel.locator('[data-field="browser-slot"]').fill('forms');
  await mode.selectOption('visible');
  await save.click();
  await saved();
  const read = async () => {
    const response = await page.request.get(
      `${base}/api/browser/policies?platform=hh&slot=forms&useCase=cv`
    );
    return decodeWire(
      await response.body(),
      response.headers()['content-type']
    );
  };
  assert((await read()).resolved.headless === false, 'slot overrides workflow');
  await page.route('**/api/browser/policies', (route) =>
    route.request().method() === 'POST'
      ? fulfil(route, { error: 'fixture save failed' }, 503)
      : route.continue()
  );
  await mode.selectOption('headless');
  assert(
    (await panel.locator('[data-browser-status="saved"]').count()) === 0,
    'editing clears the saved claim'
  );
  await save.click();
  await panel.locator('[data-browser-status="failed"]').waitFor();
  assert((await mode.inputValue()) === 'headless', 'failure retains selection');
  assert(
    (await read()).resolved.headless === false,
    'failed save changes nothing'
  );
  await page.unroute('**/api/browser/policies');
  await save.click();
  await saved();
  assert((await read()).resolved.headless === true, 'retry saves selection');
  await mode.selectOption('inherit');
  await save.click();
  await saved();
  assert((await read()).resolved.scope === 'case', 'inherit restores workflow');
  await verifyArchiveUpload(page, LINO_TEXT);
  await page.setViewportSize({ width: 390, height: 844 });
  await panel.scrollIntoViewIfNeeded();
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= globalThis.innerWidth
    ),
    'mobile settings fit the viewport'
  );
  // A browser-only/mobile client must not offer a local desktop launch setting.
  await page.route('**/api/browser/policies', (route) =>
    fulfil(route, { available: false })
  );
  await page.reload();
  await until(
    async () => (await panel.count()) === 0,
    'unavailable settings hidden'
  );
  await page.unroute('**/api/browser/policies');
};

// Raw uploads still use XHR for progress regardless of the reply encoding.
const verifyArchiveUpload = async (page, type) => {
  const [uploaded, uploadResponse] = await Promise.all([
    page.evaluate(async (type) => {
      let progress = 0;
      const file = new globalThis.File(
        [
          `[25.10.2026, 14:32:11] Fixture A: Hello (${type})\n[25.10.2026, 14:33:00] Fixture B: Reply`,
        ],
        'fixture-chat.txt',
        { type: 'text/plain' }
      );
      const result = await globalThis.__msApi.archiveUpload('whatsapp', file, {
        onProgress: () => progress++,
      });
      return { result, progress };
    }, type),
    page.waitForResponse((response) =>
      response.url().includes('/api/archive/upload')
    ),
  ]);
  assert(
    uploaded.result.imported === 2 && uploaded.progress > 0,
    'XHR upload and progress'
  );
  assert(
    uploadResponse.request().headers()['content-type'] ===
      'application/octet-stream',
    'raw upload bytes'
  );
  await assertRepresentation(uploadResponse, type);
};

await finish(async () => {
  // WebKit can reject a probe before it reaches Playwright's routing layer.
  await page.addInitScript(
    ({ origin, probe }) => {
      const request = globalThis.fetch.bind(globalThis);
      globalThis.fetch = (target, options) =>
        typeof target === 'string' &&
        target.endsWith(probe) &&
        new URL(target, origin).origin !== origin
          ? Promise.resolve(new globalThis.Response(null, { status: 503 }))
          : request(target, options);
    },
    { origin: base, probe: DISCOVERY_PATH }
  );
  if (process.env.BROWSER_PEER_SYNC_ONLY === '1') {
    await verifyBrowserPeerSync();
    return;
  }
  if (process.env.LINO_HTTP_ONLY !== '1') {
    await verifyBrowserPeerSync();
    await verifyBrowserPolicies();
  }
  await verifyLinoPreference({ page, base });
});

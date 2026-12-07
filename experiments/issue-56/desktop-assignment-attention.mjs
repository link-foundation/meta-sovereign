// Isolated Electron and Chromium session using the real Forms review owner.
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { makeBrowserCommander } from 'browser-commander';
import { app, BrowserWindow, ipcMain, Notification } from 'electron';
import { chromium } from 'playwright';
import { DesktopOwnerAttention } from '../../js/electron/owner-attention.js';
import { createMainWindow } from '../../js/electron/window.js';
import { ATTENTION_ACKNOWLEDGED_MS } from '../../js/src/automation/attention-policy.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { LINO_TEXT } from '../../js/src/transport/lino.js';
import { formReviewHttp } from '../../js/tests/helpers/forms-review-http.mjs';
import { assignmentFixtureHtml } from './forms-assignment-fixture.mjs';

const directory = mkdtempSync(join(tmpdir(), 'meta-assignment-attention-'));
app.setPath('userData', directory);
app.setPath('sessionData', directory);
app.on('window-all-closed', () => {});

const site = createServer((request, response) => {
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.end(
    request.url.startsWith('/assignment')
      ? assignmentFixtureHtml
      : '<!doctype html><title>Private attention fixture</title>'
  );
});

const waitFor = async (check) => {
  for (let attempt = 0; attempt < 70; attempt++) {
    if (check()) {
      return;
    }
    await wait(50);
  }
  assert.ok(check(), 'Electron did not finish handling the native action');
};

const run = async () => {
  let browser;
  let server;
  let renderer;
  let controller;
  const deadline = setTimeout(() => app.exit(1), 25000);
  try {
    await app.whenReady();
    await new Promise((resolve, reject) => {
      site.once('error', reject);
      site.listen(0, '127.0.0.1', resolve);
    });
    const { port } = site.address();
    const origin = `http://127.0.0.1:${port}`;
    browser = await chromium.launch({
      executablePath: process.env.META_SOVEREIGN_TEST_CHROMIUM,
      headless: false,
      args: ['--disable-dev-shm-usage', '--renderer-process-limit=2'],
      timeout: 5000,
    });
    const context = await browser.newContext();
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort()
    );
    const background = await context.newPage();
    await background.goto(origin);
    const pages = new Map();
    const focus = [];
    let acknowledgement;
    const now = Date.now();
    const fixture = await formReviewHttp(
      {
        store: createMemoryStore(),
        openSession: async () => {
          const page = await context.newPage();
          const commander = makeBrowserCommander({
            page,
            enableNetworkTracking: false,
            enableNavigationManager: false,
            enableDialogManager: false,
          });
          const bringToFront = page.bringToFront.bind(page);
          page.bringToFront = async () => {
            assert.equal(renderer.isDestroyed(), true);
            await bringToFront();
            focus.push(page.url());
          };
          page.on('framenavigated', (frame) => {
            if (frame === page.mainFrame()) {
              pages.set(frame.url(), page);
            }
          });
          return {
            page,
            commander,
            policy: { headless: false },
            async close() {
              await commander.destroy();
              await page.close();
            },
          };
        },
      },
      LINO_TEXT
    );
    server = fixture.server;
    controller = new DesktopOwnerAttention({
      Notification,
      owner: server.ownerAttention,
      now: () => now,
      setInterval: () => ({}),
      clearInterval: () => {},
    });
    renderer = await createMainWindow({
      app,
      BrowserWindow,
      ipcMain,
      port,
      attention: controller,
    });
    assert.deepEqual(
      await renderer.webContents.executeJavaScript(
        "metaSovereignShell.ownerAttention.configure({enabled:true,sound:false,locale:'en'})"
      ),
      { visual: true, audio: false }
    );
    renderer.destroy();

    const held = async (index) => {
      const url = `${origin}/assignment-${index}`;
      const { session } = await fixture.post('open', {
        url,
        autoCapture: false,
        learn: false,
      });
      const plan = await fixture.post('plan', { id: session.id });
      assert.equal(plan.planning.assignment.state, 'needs-repository');
      assert.equal(plan.planning.proposed, 0);
      const [notice] = await server.ownerAttention.read();
      assert.equal(notice.kind, 'form-assignment');
      assert.equal(notice.requestId, plan.reviewPlan.id);
      assert.equal(notice.browserSlot, session.browserSlot);
      assert.equal(notice.focusAvailable, true);
      await background.bringToFront();
      assert.deepEqual(await server.ownerAttention.browserState(notice), {
        active: true,
        focused: false,
      });
      return { session, url, notice };
    };
    const first = await held(1);
    await controller.refresh();
    await waitFor(() => focus.length === 1);
    assert.deepEqual(focus, [first.url]);
    assert.deepEqual(await server.ownerAttention.browserState(first.notice), {
      active: true,
      focused: true,
    });
    assert.equal(
      await pages.get(first.url).evaluate(() => globalThis.submissions),
      0
    );
    await fixture.post('close', { id: first.session.id });
    assert.deepEqual(await server.ownerAttention.read(), []);
    assert.deepEqual(await server.ownerAttention.focus(first.notice), {
      ok: false,
    });

    const second = await held(2);
    await controller.refresh();
    await waitFor(() => {
      acknowledgement = [...controller.entries.values()].find(
        ({ item }) => item.requestId === second.notice.requestId
      );
      return acknowledgement?.next === now + ATTENTION_ACKNOWLEDGED_MS;
    });
    assert.equal(acknowledgement.release, null);
    assert.deepEqual(focus, [first.url]);
    assert.deepEqual(await server.ownerAttention.read(), [second.notice]);
    assert.equal(
      await pages.get(second.url).evaluate(() => globalThis.submissions),
      0
    );
    await fixture.post('close', { id: second.session.id });
    assert.deepEqual(await server.ownerAttention.read(), []);
    await controller.refresh();
    assert.equal(controller.entries.size, 0);
    console.log(
      JSON.stringify({
        electron: process.versions.electron,
        chromium: browser.version(),
        rendererDestroyed: renderer.isDestroyed(),
        exactReviewFocused: true,
        staleReviewRefused: true,
        laterKeptHeld: true,
        noSubmissions: true,
      })
    );
  } finally {
    controller?.close();
    if (renderer && !renderer.isDestroyed()) {
      renderer.destroy();
    }
    await server?.close();
    await browser?.close();
    if (site.listening) {
      site.closeAllConnections();
      await new Promise((resolve) => site.close(resolve));
    }
    await rm(directory, { recursive: true, force: true });
    clearTimeout(deadline);
  }
};

run().then(
  () => app.exit(0),
  (error) => {
    console.error(error);
    app.exit(1);
  }
);

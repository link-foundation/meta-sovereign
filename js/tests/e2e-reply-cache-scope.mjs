import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildReplyIndex } from '../src/replies/reply-graph.js';
import { encodeWire, LINO_TEXT } from '../src/transport/lino.js';
import { browserOf } from './helpers/e2e-chat.mjs';
import { startSnapshotFixture } from './helpers/browser-storage-fixture.mjs';

const before = process.env.REPLY_SCOPE_BEFORE;
const screenshot = process.env.REPLY_SCOPE_SCREENSHOT;
const question = 'Can we meet on Friday?';
const { browserType, engine } = await browserOf('reply-cache-scope');
const fixture = await startSnapshotFixture({
  before,
  entry: `export { api } from './js/src/web/dom.js';
    export { pickSnapshotDriver } from './js/src/storage/browser-store.js';
    export { saveServerOverride, clearServerOverride } from './js/src/web/discover.js';
    export { setActiveAccount } from './js/src/web/telegram-account-scope.js';
    ${screenshot ? "export const mountApp = () => import('./js/src/web/app.js');" : ''}`,
});
let browser;
try {
  browser = await browserType.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1200, height: 800 },
  });
  const page = await context.newPage();
  const first = new URL(fixture.url).origin;
  const second = 'https://workspace-b.invalid';
  const errors = [];
  const online = new Map([[first, model('alpha.0', 'First workspace reply')]]);
  const requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === first
      ? route.continue()
      : route.abort()
  );
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const current = online.get(url.origin);
    const headers = { 'access-control-allow-origin': first };
    requests.push([url.origin, url.pathname, url.searchParams.get('since')]);
    if (url.pathname === '/api/status' && current) {
      await route.fulfill({
        contentType: LINO_TEXT,
        headers,
        body: encodeWire({ service: 'meta-sovereign', discovery: true }),
      });
    } else if (url.pathname === '/api/suggest/model' && current) {
      await route.fulfill({
        contentType: LINO_TEXT,
        headers,
        body: encodeWire(current),
      });
    } else {
      await route.fulfill({ status: 404, headers });
    }
  });
  const load = () =>
    page.evaluate(async () => {
      const cache = await globalThis.fixture.api.replyCache();
      await cache.start();
      await cache.flush();
      const suggestions =
        cache.autocomplete({ source: 'vk', chat: '1' })?.suggestions ?? [];
      return {
        version: cache.version(),
        replies: suggestions
          .filter(({ kind }) => kind === 'reply')
          .map(({ text }) => text),
      };
    });
  const open = async () => {
    await page.goto(fixture.url);
    await page.evaluate(
      async (side) => {
        globalThis.fixture = await import(`/${side}.js`);
        globalThis.localStorage.setItem(
          'metaSovereignBrowserPeerSyncDisabled',
          'true'
        );
      },
      before ? 'before' : 'after'
    );
    return load();
  };
  const select = (origin) =>
    page.evaluate((choice) => {
      if (choice) {
        globalThis.fixture.saveServerOverride(choice);
      } else {
        globalThis.fixture.clearServerOverride();
      }
    }, origin);

  const alpha = { version: 'alpha.0', replies: ['First workspace reply'] };
  const beta = { version: 'beta.0', replies: ['Second workspace reply'] };
  const empty = { version: '', replies: [] };
  assert.deepEqual(await open(), alpha);
  // An older installation can have a persisted model with no source identity.
  const legacy = model('legacy.0', 'Unattributed reply');
  if (!before) {
    await page.evaluate(async ({ links, ...header }) => {
      const driver = globalThis.fixture.pickSnapshotDriver(
        'meta-sovereign:reply-model'
      );
      await driver.save({
        links: [{ id: 'reply-model', ...header }, ...links],
      });
    }, legacy);
  }
  online.clear();
  await select(second);
  const unavailable = await open();
  console.log(
    '[reply-cache-scope] unvisited offline workspace',
    JSON.stringify(unavailable)
  );
  if (screenshot) {
    await captureChat(page, alpha.replies[0]);
  }
  assert.deepEqual(unavailable, empty);

  online.set(second, model(beta.version, beta.replies[0]));
  requests.length = 0;
  assert.deepEqual(await open(), beta);
  assert.deepEqual(
    requests.filter(([, pathname]) => pathname === '/api/suggest/model'),
    [[second, '/api/suggest/model', '']]
  );
  online.clear();
  assert.deepEqual(await open(), beta);
  await page.evaluate(() => globalThis.fixture.setActiveAccount(2));
  assert.deepEqual(await open(), empty);
  await page.evaluate(() => globalThis.fixture.setActiveAccount(1));
  await select(first);
  assert.deepEqual(await open(), alpha);
  await select(null);
  assert.deepEqual(await open(), alpha);
  assert.equal(
    await page.evaluate(async () => {
      const driver = globalThis.fixture.pickSnapshotDriver(
        'meta-sovereign:reply-model'
      );
      return (await driver.load()).links[0].version;
    }),
    legacy.version
  );
  assert.deepEqual(errors, []);
  console.log(`[e2e-reply-cache-scope] OK (${engine})`);
} finally {
  try {
    await browser?.close();
  } finally {
    await fixture.close();
  }
}

function model(version, body) {
  const start = Date.now() - 60_000;
  const message = (id, chat, sender, text, delay) => ({
    id: `msg:vk:${chat}:${id}`,
    source: 'vk',
    chat,
    sender,
    body: text,
    timestamp: new Date(start + delay).toISOString(),
  });
  return {
    version,
    self: ['me'],
    windowMs: 86_400_000,
    links: buildReplyIndex([
      message(1, '2', 'friend', question, 0),
      message(2, '2', 'me', body, 1000),
      message(1, '3', 'friend', question, 0),
      message(2, '3', 'me', body, 1000),
      message(1, '1', 'friend', question, 3000),
    ]).modelLinks(),
  };
}

async function captureChat(page, staleReply) {
  await page.evaluate(async (body) => {
    await globalThis.fixture.api.put({
      id: 'msg:vk:1:1',
      source: 'vk',
      chat: '1',
      chatName: 'Offline conversation',
      chatType: 'personal_chat',
      sender: 'friend',
      senderName: 'Fixture contact',
      body,
      timestamp: new Date().toISOString(),
      raw: { id: 1 },
    });
    globalThis.localStorage.setItem('metaSovereignOfferBrowserOnly', 'true');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true })
    );
  }, question);
  const root = path.resolve('js/src/web');
  const index = await readFile(path.join(root, 'index.html'), 'utf8');
  await page.route('**/scope-app', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: index.replace(
        '<script type="module" src="./app.min.js"></script>',
        `<script type="module">import { mountApp } from '/${before ? 'before' : 'after'}.js'; mountApp();</script>`
      ),
    })
  );
  await page.route('**/*.css', (route) =>
    route.fulfill({
      contentType: 'text/css',
      path: path.join(
        root,
        path.basename(new URL(route.request().url()).pathname)
      ),
    })
  );
  await page.goto(new URL('/scope-app#chat=vk:1', fixture.url).href);
  await page.getByText(question, { exact: true }).waitFor({ timeout: 8000 });
  await page.evaluate(
    async (side) => {
      const { api } = await import(`/${side}.js`);
      const cache = await api.replyCache();
      await cache.start();
    },
    before ? 'before' : 'after'
  );
  const reply = page.getByRole('button', { name: staleReply, exact: true });
  if (before) {
    await reply.waitFor({ timeout: 8000 });
  }
  await page.screenshot({ path: screenshot, animations: 'disabled' });
  assert.equal(await reply.count(), before ? 1 : 0);
}

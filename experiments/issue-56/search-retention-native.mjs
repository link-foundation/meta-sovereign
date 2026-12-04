import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as bc from 'browser-commander';
import { chromium } from 'playwright';
import { openBrowserSession } from '../../js/src/cv/browser.js';
import { jobBrowserProfile } from '../../js/src/jobs/browser-profile.js';
import { createVacancyService } from '../../js/src/jobs/service.js';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

const storeDir = await mkdtemp(join(tmpdir(), 'ms-search-browser-'));
const profileDir = await jobBrowserProfile({ storeDir });
const store = createMemoryStore();
const defaultOptions = { profileDir, headless: true, persistent: true };
const records = [];
const html = `<!doctype html><article data-qa="vacancy-serp__vacancy">
<a data-qa="serp-item__title" href="https://hh.ru/vacancy/123">Python engineer</a>
<span data-qa="vacancy-serp__vacancy-employer">Fixture employer</span>
</article>`;
const handleFixture = (route) => {
  const url = new URL(route.request().url());
  return url.origin === 'https://hh.ru' && url.pathname === '/search/vacancy'
    ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html })
    : route.abort('blockedbyclient');
};
const controlledLaunch = (settings) => ({
  ...settings,
  executablePath: process.env.E2E_EXECUTABLE_PATH || chromium.executablePath(),
  args: [
    ...settings.args,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--disable-background-networking',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
  ],
});
const openNative = async (options) => {
  const session = await openBrowserSession({
    ...options,
    prepare: async () => {},
    importers: {
      'browser-commander': async () => ({
        ...bc,
        connectOrLaunch: (settings) =>
          bc.connectOrLaunch(controlledLaunch(settings)),
        launchBrowser: (settings) =>
          bc.launchBrowser(controlledLaunch(settings)),
      }),
    },
  });
  await session.page.context().route('**/*', handleFixture);
  return session;
};
const openSession = async (options) => {
  const session = await openNative(options);
  const record = {
    native: true,
    reused: session.reused === true,
    target: session.persistent?.targetId,
    tabs: session.page.context().pages().length,
    closed: false,
    detached: false,
  };
  records.push(record);
  return {
    ...session,
    ...(session.detach && {
      async detach() {
        await session.detach();
        record.detached = true;
      },
    }),
    async close() {
      await session.close();
      record.closed = true;
    },
  };
};
const readMetadata = async () =>
  JSON.parse(
    await readFile(join(profileDir, '.browser-commander-session.json'), 'utf8')
  );
const cleanup = async () => {
  try {
    await readMetadata();
    const remaining = await openNative(defaultOptions);
    await remaining.close();
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  } finally {
    await rm(storeDir, { recursive: true, force: true });
  }
};

const browser = { storeDir, openSession };
const verify = async () => {
  const service = createVacancyService({ store, ...browser });
  const search = (input = {}) =>
    service.search({
      headless: true,
      keepBrowserOpen: true,
      browserIdleTimeout: 1,
      ...input,
    });
  try {
    const first = await search();
    assert.equal(first.browser?.state, 'retained');
    assert.equal(first.browser.idleTimeoutMs, 60000);
    const initial = await readMetadata();
    if (process.argv.includes('--owner-dialog')) {
      await verifyOwnerDialog(search, initial);
      return;
    }
    const owner = await openNative(defaultOptions);
    const context = owner.page.context();
    const other = await context.newPage();
    await other.setContent('<textarea>Owner draft</textarea>');
    await other.goto('data:text/html,<textarea>Owner draft</textarea>');
    await owner.detach();
    await assert.rejects(search(), { code: 'jobs-browser-in-use' });
    const second = await search({
      headless: false,
      singleTab: false,
      query: 'Rust',
    });
    assert.equal(second.browser?.headless, true);
    const reused = await readMetadata();
    assert.equal(reused.pid, initial.pid);
    assert.equal(reused.targetId, initial.targetId);
    assert.equal(reused.idleTimeoutMs, 60000);
    const held = await openNative(defaultOptions);
    const draft = held.page
      .context()
      .pages()
      .find((tab) => tab.url().startsWith('data:'));
    assert.equal(await draft.locator('textarea').inputValue(), 'Owner draft');
    await draft.close();
    const spare = await held.page.context().newPage();
    assert.equal(spare.url(), 'about:blank');
    await held.detach();
    await search();
    const inspected = await openNative(defaultOptions);
    assert.equal(inspected.page.context().pages().length, 1);
    await inspected.detach();
    const final = await search({ keepBrowserOpen: false });
    assert.equal(final.browser, undefined);
    await assert.rejects(readMetadata(), { code: 'ENOENT' });
    assert(records.every((record) => record.target === initial.targetId));
    assert(records.at(-1).closed);
    console.log(
      JSON.stringify({
        sameProcess: true,
        sameTarget: true,
        appliedIdleMs: reused.idleTimeoutMs,
        otherTabPreserved: true,
        eligibleSearchTabClosed: true,
        defaultClosed: true,
        requestedMode: 'headed',
        retainedMode: 'headless',
        providerRequests: 0,
      })
    );
  } finally {
    await service.stop();
    await cleanup();
  }
};

const verifyOwnerDialog = async (search, initial) => {
  const letter =
    '<dialog open><textarea>Unsent owner letter</textarea></dialog>';
  const owner = await openNative(defaultOptions);
  const originalUrl = owner.page.url();
  await owner.page.setContent(letter);
  await owner.detach();

  await assert.rejects(search({ query: 'Rust', singleTab: false }), {
    code: 'jobs-browser-in-use',
  });
  const inspected = await openNative(defaultOptions);
  assert.equal(inspected.page.url(), originalUrl);
  assert.equal(
    await inspected.page.locator('textarea').inputValue(),
    'Unsent owner letter'
  );
  await inspected.page.setContent(html);
  const extra = await inspected.page.context().newPage();
  await extra.goto(originalUrl);
  await extra.setContent(letter);
  await inspected.detach();

  await assert.rejects(search(), { code: 'jobs-browser-in-use' });
  const twoTabs = await openNative(defaultOptions);
  const draft = twoTabs.page
    .context()
    .pages()
    .find((tab) => tab !== twoTabs.page);
  assert.equal(draft.url(), originalUrl);
  assert.equal(
    await draft.locator('textarea').inputValue(),
    'Unsent owner letter'
  );
  await draft.setContent(`<dialog><textarea>Hidden</textarea></dialog>${html}`);
  await twoTabs.detach();

  const final = await search({ query: 'Rust' });
  assert.equal(final.browser.state, 'retained');
  const reused = await readMetadata();
  assert.equal(reused.targetId, initial.targetId);
  assert.equal(reused.pid, initial.pid);
  const tabs = await openNative(defaultOptions);
  assert.equal(tabs.page.context().pages().length, 1);
  await tabs.detach();
  console.log(
    JSON.stringify({
      retainedDialogPreserved: true,
      extraDialogPreserved: true,
      hiddenDialogAllowed: true,
      sameTarget: true,
      providerRequests: 0,
    })
  );
};

const serve = async () => {
  const server = await startServer({
    localUi: true,
    port: 0,
    tls: false,
    store,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: { ...browser, availability: async () => ({ available: true }) },
  });
  console.log(JSON.stringify({ base: `http://127.0.0.1:${server.port}` }));
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  try {
    await server.close();
  } finally {
    await cleanup();
  }
  console.log(
    JSON.stringify({
      nativeSearches: records.length,
      detached: records.filter((record) => record.detached).length,
      uniqueTargets: new Set(records.map((record) => record.target)).size,
      providerRequests: 0,
    })
  );
};

await (process.argv.includes('--serve') ? serve() : verify());

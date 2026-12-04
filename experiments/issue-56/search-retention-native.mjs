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
let loginNavigations = 0;
let loginPage;
let openDraftAfterRead = false;
const pendingDraft = 'Owner entered this workplace before the search finished.';
const draftFixture = `<!doctype html><meta charset="utf-8"><style>
body{font:16px system-ui;margin:32px} main{max-width:510px;padding:20px;border:1px solid #bbb;border-radius:8px} textarea{display:block;width:100%;margin-top:8px;font:inherit;box-sizing:border-box;padding:8px}
</style><main><h1>Work experience</h1><label>Description <textarea rows="4"></textarea></label></main>`;
const html = `<!doctype html><article data-qa="vacancy-serp__vacancy">
<a data-qa="serp-item__title" href="https://hh.ru/vacancy/123">Python engineer</a>
<span data-qa="vacancy-serp__vacancy-employer">Fixture employer</span>
</article>`;
const vacancyHtml = `<!doctype html><h1 data-qa="vacancy-title">Python engineer</h1>
<div data-qa="vacancy-description"><p>Fixture description.</p></div>`;
const resumeHtml = `<!doctype html><div data-qa="resume">
<a data-qa="resume-card-link-fixture_cv" href="https://hh.ru/resume/fixture_cv">Python engineer</a>
</div>`;
const handleFixture = (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== 'https://hh.ru') {
    return route.abort('blockedbyclient');
  }
  if (url.pathname === '/account/login') {
    loginNavigations++;
    return route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><h1>Synthetic sign-in</h1>',
    });
  }
  const body =
    url.pathname === '/search/vacancy'
      ? html
      : url.pathname === '/vacancy/123'
        ? vacancyHtml
        : url.pathname === '/applicant/resumes'
          ? resumeHtml
          : url.pathname === '/profile/edit/experience'
            ? draftFixture
            : null;
  return body
    ? route.fulfill({ contentType: 'text/html; charset=utf-8', body })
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
    '--no-proxy-server',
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
  if (options.headless === false) {
    loginPage = session.page;
  }
  const record = {
    native: true,
    reused: session.reused === true,
    target: session.persistent?.targetId,
    tabs: session.page.context().pages().length,
    closed: false,
    detached: false,
  };
  records.push(record);
  if (
    process.argv.includes('--serve') &&
    process.argv.includes('--owner-draft-at-cleanup') &&
    record.reused &&
    records.length === 2
  ) {
    openDraftAfterRead = true;
  }
  const evaluate = session.commander.evaluate.bind(session.commander);
  session.commander.evaluate = async (...args) => {
    const result = await evaluate(...args);
    if (openDraftAfterRead) {
      openDraftAfterRead = false;
      const ownerPage = await session.page.context().newPage();
      await ownerPage.goto('https://hh.ru/profile/edit/experience');
      await ownerPage.locator('textarea').fill(pendingDraft);
      if (process.env.OWNER_DRAFT_BEFORE_SCREENSHOT) {
        await ownerPage.locator('main').screenshot({
          path: process.env.OWNER_DRAFT_BEFORE_SCREENSHOT,
        });
      }
    }
    return result;
  };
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
    const reuse = process.argv.includes('--reuse-login-handoff');
    if (reuse || process.argv.includes('--login-handoff')) {
      await verifyLoginHandoff(service, search, reuse);
      return;
    }
    const first = await search();
    assert.equal(first.browser?.state, 'retained');
    assert.equal(first.browser.idleTimeoutMs, 60000);
    const initial = await readMetadata();
    if (process.argv.includes('--owner-dialog')) {
      await verifyOwnerDialog(search, initial);
      return;
    }
    if (process.argv.includes('--owner-draft-at-cleanup')) {
      await verifyOwnerDraftAtCleanup(search, initial);
      return;
    }
    if (process.argv.includes('--collect')) {
      await verifyCollection(service, search, initial);
      return;
    }
    if (process.argv.includes('--failed-read')) {
      await verifyFailedRead(service, initial);
      return;
    }
    if (process.argv.includes('--discovery')) {
      await verifyDiscovery(service, initial);
      return;
    }
    if (process.argv.includes('--login-visibility')) {
      await verifyLoginVisibility(service, search, initial);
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

const verifyOwnerDraftAtCleanup = async (search, initial) => {
  openDraftAfterRead = true;
  const result = await search({ keepBrowserOpen: false, query: 'Rust' });
  assert.equal(result.cards.length, 1);
  const stopped = records.at(-1);
  console.log(
    JSON.stringify({ closed: stopped.closed, detached: stopped.detached })
  );
  assert.equal(stopped.detached, true);
  assert.equal(stopped.closed, false);
  const retained = await readMetadata();
  assert.equal(retained.targetId, initial.targetId);
  assert.equal(retained.pid, initial.pid);
  const inspected = await openNative(defaultOptions);
  try {
    const draft = inspected.page
      .context()
      .pages()
      .find((tab) => tab.url() === 'https://hh.ru/profile/edit/experience');
    assert.equal(await draft.locator('textarea').inputValue(), pendingDraft);
    if (process.env.OWNER_DRAFT_AFTER_SCREENSHOT) {
      await draft.locator('main').screenshot({
        path: process.env.OWNER_DRAFT_AFTER_SCREENSHOT,
      });
    }
    await draft.close();
  } finally {
    await inspected.detach();
  }
  await search({ keepBrowserOpen: false });
  await assert.rejects(readMetadata(), { code: 'ENOENT' });
  assert.equal(records.at(-1).closed, true);
  console.log(
    JSON.stringify({
      ownerDraftPreserved: true,
      sameSearchTarget: true,
      idleBrowserClosedAfterNextSearch: true,
      providerRequests: 0,
    })
  );
};

const verifyLoginVisibility = async (service, search, initial) => {
  const input = { requestId: 'native-login-visibility', headless: false };
  await assert.rejects(service['login-open'](input), {
    code: 'jobs-login-retained-headless',
  });
  const { login } = await service['login-status'](input);
  assert.equal(login.state, 'failed');
  assert.equal(login.active, false);
  assert.equal(login.authentication, 'unverified');
  assert.deepEqual(service['login-attention']().attention, []);
  assert.equal(loginNavigations, 0);
  assert(records.at(-1).detached);
  assert(!records.at(-1).closed);
  const afterRefusal = await readMetadata();
  assert.equal(afterRefusal.idleTimeoutMs, initial.idleTimeoutMs);
  const next = await search();
  assert.equal(next.browser.headless, true);
  const retained = await readMetadata();
  assert.equal(retained.pid, initial.pid);
  assert.equal(retained.targetId, initial.targetId);
  console.log(
    JSON.stringify({
      login: login.state,
      sameSearchProcess: true,
      sameSearchTarget: true,
      retainedIdleTimeoutMs: afterRefusal.idleTimeoutMs,
      authentication: login.authentication,
      loginNavigations,
      providerRequests: 0,
    })
  );
};

const verifyLoginHandoff = async (service, search, reuse) => {
  let existing;
  if (reuse) {
    await search({ headless: false, browserIdleTimeout: 2 });
    existing = await readMetadata();
  }
  const input = {
    requestId: 'native-login-handoff',
    headless: false,
    keepBrowserOpen: true,
    browserIdleTimeout: 1,
  };
  const { login } = await service['login-open'](input);
  const loginController = records.at(-1);
  const expectedIdleMs = reuse ? 120000 : 60000;
  assert.equal(login.canRetainBrowser, true);
  assert.equal(login.browserIdleTimeoutMs, expectedIdleMs);
  assert.equal(loginNavigations, 1);
  await assert.rejects(service['login-release'](input), {
    code: 'jobs-login-handoff-page',
  });
  const initial = await readMetadata();
  assert.equal(initial.idleTimeoutMs, expectedIdleMs);
  if (existing) {
    assert.equal(initial.pid, existing.pid);
    assert.equal(initial.targetId, existing.targetId);
  }
  await loginPage.goto('https://hh.ru/search/vacancy');
  const { login: retained } = await service['login-release'](input);
  assert.equal(retained.state, 'retained');
  assert.equal(retained.authentication, 'unverified');
  assert.equal(retained.retainedIdleTimeoutMs, expectedIdleMs);
  assert.deepEqual(service['login-attention']().attention, []);
  assert(loginController.detached);
  const next = await search();
  assert.equal(next.browser.headless, false);
  const reused = await readMetadata();
  assert.equal(reused.pid, initial.pid);
  assert.equal(reused.targetId, initial.targetId);
  assert.equal(reused.idleTimeoutMs, 60000);
  await search({ keepBrowserOpen: false });
  assert(records.at(-1).closed);
  await assert.rejects(readMetadata(), { code: 'ENOENT' });
  console.log(
    JSON.stringify({
      retained: true,
      sameProcess: true,
      sameTarget: true,
      idleTimeoutMs: reused.idleTimeoutMs,
      loginIdleTimeoutMs: expectedIdleMs,
      authentication: retained.authentication,
      loginNavigations,
      defaultClosed: true,
      providerRequests: 0,
    })
  );
};

const verifyDiscovery = async (service, initial) => {
  const input = {
    requestId: 'native-retained-discovery',
    confirm: true,
    latestResume: true,
    resumeLanguage: 'any',
    headless: true,
    keepBrowserOpen: true,
    browserIdleTimeout: 1,
    salaryLadder: false,
    durationMs: 120000,
  };
  await service['discovery-start'](input);
  await service['discovery-drain'](input);
  const { discovery } = await service['discovery-status'](input);
  assert.equal(discovery.phase, 'completed', discovery.code);
  assert.equal(discovery.options.search.resume, 'fixture_cv');
  assert.equal(discovery.options.browserIdleTimeout, 1);
  assert.equal(discovery.entries[0].card.title, 'Python engineer');
  assert.equal(discovery.entries.length, 1);
  const retained = await readMetadata();
  assert.equal(retained.targetId, initial.targetId);
  assert.equal(retained.pid, initial.pid);
  assert.equal(records.length, 4);
  assert(
    records.every(
      (record) => record.target === initial.targetId && record.detached
    )
  );
  assert.equal((await service.stored()).entries.length, 1);
  await service['discovery-start'](input);
  assert.equal(records.length, 4);
  console.log(
    JSON.stringify({
      resumeSelected: true,
      descriptionsSaved: 1,
      retainedSteps: records.length,
      sameProcess: true,
      sameTarget: true,
      replayOpenedBrowser: false,
      providerRequests: 0,
    })
  );
};

const verifyFailedRead = async (service, initial) => {
  const owner = await openNative(defaultOptions);
  const other = await owner.page.context().newPage();
  await other.goto('data:text/html,<textarea>Owner draft</textarea>');
  await owner.detach();

  await assert.rejects(
    service.collect({
      url: 'https://hh.ru/vacancy/404',
      headless: true,
      keepBrowserOpen: true,
      browserIdleTimeout: 1,
      singleTab: false,
    })
  );
  const remaining = await readMetadata();
  assert.equal(remaining.pid, initial.pid);
  assert.equal(remaining.targetId, initial.targetId);
  const inspected = await openNative(defaultOptions);
  const draft = inspected.page
    .context()
    .pages()
    .find((tab) => tab.url().startsWith('data:'));
  assert.equal(await draft.locator('textarea').inputValue(), 'Owner draft');
  await inspected.detach();
  assert.equal(records.at(-1).closed, false);
  assert.equal(records.at(-1).detached, true);
  assert.deepEqual((await service.stored()).entries, []);
  console.log(
    JSON.stringify({
      ownerTabPreserved: true,
      sameProcess: true,
      sameTarget: true,
      failedVacancyCached: false,
      providerRequests: 0,
    })
  );
};

const verifyCollection = async (service, search, initial) => {
  const url = 'https://hh.ru/vacancy/123';
  const options = {
    url,
    headless: true,
    keepBrowserOpen: true,
    browserIdleTimeout: 1,
  };
  const live = await service.collect(options);
  assert.equal(live.description, 'Fixture description.');
  assert.equal(live.browser?.state, 'retained');
  assert.equal(live.browser.idleTimeoutMs, 60000);
  const afterLive = await readMetadata();
  assert.equal(afterLive.pid, initial.pid);
  assert.equal(afterLive.targetId, initial.targetId);
  const opened = records.length;
  const cached = await service.collect(options);
  assert.equal(cached.description, live.description);
  assert.deepEqual(cached.browser, {
    state: 'cache-only',
    slot: live.browser.slot,
  });
  assert.equal(records.length, opened);
  const refreshed = await service.collect({ ...options, refresh: true });
  assert.equal(refreshed.browser?.state, 'retained');
  assert.equal((await readMetadata()).targetId, initial.targetId);
  assert.equal((await search()).browser.state, 'retained');
  assert.equal((await readMetadata()).pid, initial.pid);
  await search({ keepBrowserOpen: false });
  await assert.rejects(readMetadata(), { code: 'ENOENT' });
  assert(records.every((record) => record.target === initial.targetId));
  assert(records.at(-1).closed);
  console.log(
    JSON.stringify({
      retainedCollection: true,
      cachedCollectionOpenedBrowser: false,
      retainedRefresh: true,
      sameProcess: true,
      sameTarget: true,
      defaultClosed: true,
      providerRequests: 0,
    })
  );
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
  const reuse = process.argv.includes('--reuse-login-handoff');
  if (reuse) {
    const service = createVacancyService({ store, ...browser });
    try {
      await service.search({
        headless: false,
        keepBrowserOpen: true,
        browserIdleTimeout: 2,
      });
    } finally {
      await service.stop();
    }
  }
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
  console.log(
    JSON.stringify({
      base: `http://127.0.0.1:${server.port}`,
      pid: process.pid,
    })
  );
  const returnToSearch = () => {
    void loginPage?.goto('https://hh.ru/search/vacancy').then(
      () => console.log(JSON.stringify({ fixturePage: 'search' })),
      (error) => console.error(error)
    );
  };
  if (reuse || process.argv.includes('--login-handoff')) {
    process.on('SIGUSR2', returnToSearch);
  }
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  try {
    await server.close();
  } finally {
    process.off('SIGUSR2', returnToSearch);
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

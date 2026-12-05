import assert from 'node:assert/strict';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { parseArgs } from '../src/cli/lino-args.js';
import { openJobBrowserSlot } from '../src/jobs/browser-slot-owner.js';
import { hhSearchUrl, jobsSearchBrowserOptions } from '../src/jobs/options.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import {
  foregroundVacancySearchInput,
  vacancySearchInput,
} from '../src/web/vacancy-search-input.js';
import { createVacancyApi } from '../src/web/vacancy-api.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { resumeListFixture } from '../../experiments/issue-56/resume-list-fixture.mjs';
import {
  fakeVacancySession,
  gate,
  searchFixture,
  vacancySnapshotFixture,
  vacancyUrl,
} from '../../experiments/issue-56/vacancy-fixture.mjs';

const url = 'https://hh.ru/search/vacancy';
const keep = { keepBrowserOpen: true, browserIdleTimeout: 7, singleTab: false };
const tempDir = async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'search-retention-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
};

const opener =
  (calls, document = searchFixture) =>
  async (options) => {
    calls.push({ persistent: options.persistent, idleMs: options.idleMs });
    let destination;
    const session = fakeVacancySession();
    session.commander.goto = async ({ url: value }) => {
      destination = value;
      return { navigated: true, verified: true, status: 'ready' };
    };
    session.commander.evaluate = async () => document(destination);
    session.policy = { headless: false };
    session.detach = async () => calls.push('detach');
    session.close = async () => calls.push('close');
    return session;
  };

const vacancyDocument = () => ({
  ...vacancySnapshotFixture(),
  challenge: false,
});
const discoveryDocument = (destination) => {
  const { pathname } = new URL(destination);
  if (pathname === '/applicant/resumes') {
    return resumeListFixture();
  }
  if (pathname === '/vacancy/123') {
    return vacancyDocument();
  }
  return searchFixture(destination);
};

test('foreground CLI retention is opt-in and accepts a typed idle limit', async (t) => {
  const calls = [];
  const output = [];
  const storeDir = await tempDir(t);
  const commands = createVacancyCommands({
    openStore: async () => createMemoryStore(),
    openSession: opener(calls),
  });
  const run = (flags) =>
    commands['vacancies-search'](
      parseArgs([`--store=${storeDir}`, ...flags]),
      (value) => output.push(decodeWire(value))
    );
  assert.equal(await run([]), 0);
  assert.equal(
    await run([
      '--keep-browser-open',
      '--browser-idle-timeout=7',
      '--no-single-tab',
    ]),
    0
  );
  assert.deepEqual(calls, [
    { persistent: undefined, idleMs: undefined },
    'close',
    { persistent: true, idleMs: 420000 },
    'detach',
  ]);
  assert.equal(output[0].browser, undefined);
  assert.deepEqual(output[1].browser, {
    state: 'retained',
    slot: 'jobs',
    idleTimeoutMs: 420000,
    headless: false,
  });
});

test('collection CLI only reports a retained browser after a live read', async (t) => {
  const calls = [];
  const output = [];
  const storeDir = await tempDir(t);
  const store = createMemoryStore();
  const commands = createVacancyCommands({
    openStore: async () => store,
    openSession: opener(calls, vacancyDocument),
  });
  const run = () =>
    commands['vacancies-collect'](
      parseArgs([
        `--store=${storeDir}`,
        `--url=${vacancyUrl}`,
        '--keep-browser-open',
        '--browser-idle-timeout=7',
        '--no-single-tab',
      ]),
      (value) => output.push(decodeWire(value))
    );
  assert.equal(await run(), 0);
  assert.equal(await run(), 0);
  assert.deepEqual(
    output.map(({ browser }) => browser.state),
    ['retained', 'cache-only']
  );
  assert.deepEqual(calls, [{ persistent: true, idleMs: 420000 }, 'detach']);
});

test('discovery CLI keeps its typed browser settings through the completed run', async (t) => {
  const calls = [];
  const output = [];
  const storeDir = await tempDir(t);
  const commands = createVacancyCommands({
    openStore: async () => createMemoryStore(),
    openSession: opener(calls, discoveryDocument),
  });
  assert.equal(
    await commands['vacancies-discovery-start'](
      parseArgs([
        `--store=${storeDir}`,
        '--request-id=retained-cli-discovery',
        '--latest-resume',
        '--resume-language=any',
        '--no-salary-ladder',
        '--keep-browser-open',
        '--browser-idle-timeout=7',
        '--no-single-tab',
      ]),
      (value) => output.push(decodeWire(value))
    ),
    0
  );
  const { discovery } = output.at(-1);
  assert.equal(discovery.phase, 'completed');
  assert.equal(discovery.options.browserIdleTimeout, 7);
  assert.equal(discovery.options.singleTab, false);
  assert.equal(calls.filter((event) => event === 'detach').length, 3);
});

for (const media of [LINO_TEXT, LINO_BINARY]) {
  test(`foreground browser retention crosses ${media}`, async (t) => {
    const calls = [];
    const storeDir = await tempDir(t);
    await withRoutes(
      async (base) => {
        const answer = await wirePost(base, 'search', { url, ...keep }, media);
        assert.equal(answer.status, 200);
        assert.equal(answer.value.browser.state, 'retained');
        assert.equal(answer.value.browser.idleTimeoutMs, 420000);
        const denied = await wirePost(
          base,
          'search',
          { ...keep, browserIdleTimeout: 0 },
          media
        );
        assert.equal(denied.status, 400);
        assert.equal(denied.value.code, 'jobs-input');
        assert.deepEqual(calls, [
          { persistent: true, idleMs: 420000 },
          'detach',
        ]);
      },
      {
        service: {
          storeDir,
          readSearch: undefined,
          openSession: opener(calls),
        },
      }
    );
  });

  test(`collection retention distinguishes a native read and cache reuse through ${media}`, async (t) => {
    const calls = [];
    const storeDir = await tempDir(t);
    await withRoutes(
      async (base) => {
        const request = { url: vacancyUrl, ...keep };
        const first = await wirePost(base, 'collect', request, media);
        assert.equal(first.status, 200);
        assert.equal(first.value.browser.state, 'retained');
        assert.equal(first.value.browser.idleTimeoutMs, 420000);

        const cached = await wirePost(base, 'collect', request, media);
        assert.equal(cached.status, 200);
        assert.deepEqual(cached.value.browser, {
          state: 'cache-only',
          slot: 'jobs',
        });
        assert.equal(cached.value.id, first.value.id);
        assert.equal(cached.value.description, first.value.description);

        const plain = await wirePost(
          base,
          'collect',
          { url: vacancyUrl },
          media
        );
        assert.equal(plain.value.browser, undefined);
        assert.deepEqual(calls, [
          { persistent: true, idleMs: 420000 },
          'detach',
        ]);
      },
      {
        service: {
          storeDir,
          readVacancy: undefined,
          openSession: opener(calls, vacancyDocument),
        },
      }
    );
  });

  test(`discovery freezes the requested retained browser through ${media}`, async (t) => {
    const calls = [];
    const storeDir = await tempDir(t);
    await withRoutes(
      async (base, _requests, { context }) => {
        const request = {
          ...keep,
          confirm: true,
          latestResume: true,
          resumeLanguage: 'any',
          requestId: 'retained-discovery',
          salaryLadder: false,
        };
        const started = await wirePost(base, 'discovery-start', request, media);
        assert.equal(started.status, 200);
        await context.vacancies['discovery-drain'](request);
        const repeated = await wirePost(
          base,
          'discovery-start',
          request,
          media
        );
        assert.equal(repeated.value.discovery.phase, 'completed');
        assert.equal(repeated.value.discovery.entries.length, 1);
        assert.equal(repeated.value.discovery.options.keepBrowserOpen, true);
        assert.equal(repeated.value.discovery.options.browserIdleTimeout, 7);
        assert.equal(repeated.value.discovery.options.singleTab, false);
        assert.equal(calls.length, 6);
        for (let index = 0; index < calls.length; index += 2) {
          assert.deepEqual(calls[index], { persistent: true, idleMs: 420000 });
          assert.equal(calls[index + 1], 'detach');
        }
        const changed = await wirePost(
          base,
          'discovery-start',
          {
            ...request,
            browserIdleTimeout: 8,
          },
          media
        );
        assert.equal(changed.value.code, 'jobs-discovery-conflict');
      },
      {
        service: {
          storeDir,
          readResumes: undefined,
          readSearch: undefined,
          readVacancy: undefined,
          openSession: opener(calls, discoveryDocument),
        },
      }
    );
  });
}

test('foreground input preserves pasted URLs and discovery does not inherit retention', () => {
  const values = { searchUrl: url, mode: 'inherit', ...keep };
  assert.equal(vacancySearchInput(values, 0).keepBrowserOpen, undefined);
  assert.equal(
    foregroundVacancySearchInput(values, 1, false).singleTab,
    undefined
  );
  assert.deepEqual(foregroundVacancySearchInput(values, 1, true), {
    ...vacancySearchInput(values, 1),
    ...keep,
  });
  for (const settings of [
    { keepBrowserOpen: 'true' },
    { browserIdleTimeout: '7' },
    { browserIdleTimeout: 1441 },
    { singleTab: 'false' },
  ]) {
    assert.throws(() => jobsSearchBrowserOptions(settings), {
      code: 'jobs-input',
    });
  }
});

test('the web API only displays a retained receipt for the requested slot and timeout', async () => {
  const input = {
    ...keep,
    url: 'https://hh.ru/search/vacancy?page=0&order_by=salary_desc',
    browserSlot: 'review',
  };
  const browser = {
    state: 'retained',
    slot: 'review',
    idleTimeoutMs: 420000,
    headless: true,
  };
  let answer = {
    url: hhSearchUrl(input),
    page: 0,
    nextPage: null,
    cards: searchFixture(input.url).cards,
    capturedAt: '2026-11-12T00:00:00.000Z',
    browser,
  };
  const api = createVacancyApi({ report: async () => answer });
  assert.deepEqual((await api.vacancySearch(input)).browser, browser);
  for (const wrong of [
    undefined,
    { ...browser, slot: 'jobs' },
    { ...browser, idleTimeoutMs: 1000 },
  ]) {
    answer = { ...answer, browser: wrong };
    await assert.rejects(api.vacancySearch(input), {
      code: 'jobs-unconfirmed',
    });
  }
});

test('a forced collection refresh cannot claim it used only the cache', async () => {
  const api = createVacancyApi({
    report: async () => ({
      ...vacancySnapshotFixture(),
      browser: { state: 'cache-only', slot: 'jobs' },
    }),
  });
  const input = { url: vacancyUrl, ...keep };
  assert.deepEqual((await api.vacancyCollect(input)).browser, {
    state: 'cache-only',
    slot: 'jobs',
  });
  await assert.rejects(api.vacancyCollect({ ...input, refresh: true }), {
    code: 'jobs-unconfirmed',
  });
});

test('a symlink cannot claim the leased profile while a retained session detaches', async (t) => {
  const directory = await tempDir(t);
  const profileDir = path.join(directory, 'owned');
  const alias = path.join(directory, 'alias');
  const gateDetach = gate();
  const detachStarted = gate();
  const controller = new AbortController();
  const calls = [];
  const open = async () => ({
    detach: async () => {
      detachStarted.resolve();
      await gateDetach.promise;
    },
    close: async () => {
      calls.push('close');
    },
  });
  const retention = { idleMs: 420000, singleTab: false };
  const first = await openJobBrowserSlot(open, {
    profileDir,
    retention,
    signal: controller.signal,
  });
  await symlink(
    profileDir,
    alias,
    process.platform === 'win32' ? 'junction' : 'dir'
  );
  try {
    const stopped = assert.rejects(first.detach(), { name: 'AbortError' });
    await detachStarted.promise;
    await assert.rejects(
      openJobBrowserSlot(open, { profileDir: alias, retention }),
      { code: 'jobs-busy' }
    );
    controller.abort();
    gateDetach.resolve();
    await stopped;
    assert.deepEqual(calls, ['close']);
    const second = await openJobBrowserSlot(open, {
      profileDir: alias,
      retention,
    });
    await second.close();
    assert.deepEqual(calls, ['close', 'close']);
  } finally {
    gateDetach.resolve();
  }
});

test('refusing a retained tab outside the search leaves the owner document open', async (t) => {
  const profileDir = await tempDir(t);
  await writeFile(
    path.join(profileDir, '.browser-commander-session.json'),
    '{}'
  );
  const calls = [];
  const open = async (options) => {
    assert.equal(options.persistent, true);
    return {
      reused: true,
      page: { url: () => 'https://hh.ru/applicant/form' },
      detach: async () => {
        calls.push('detach');
      },
      close: async () => {
        calls.push('close');
      },
    };
  };
  await assert.rejects(openJobBrowserSlot(open, { profileDir }), {
    code: 'jobs-browser-in-use',
  });
  assert.deepEqual(calls, ['detach']);
});

test('a same-URL owner dialog protects both the retained tab and an extra tab', async (t) => {
  const profileDir = await tempDir(t);
  const calls = [];
  for (const ownerInOtherTab of [false, true]) {
    const active = { url: () => url, evaluate: async () => !ownerInOtherTab };
    const other = {
      url: () => url,
      evaluate: async () => ownerInOtherTab,
      close: async () => calls.push('close tab'),
    };
    active.context = () => ({ pages: () => [active, other] });
    const open = async () => ({
      reused: true,
      page: active,
      detach: async () => calls.push('detach'),
      close: async () => calls.push('close browser'),
    });
    await assert.rejects(
      openJobBrowserSlot(open, {
        profileDir,
        retention: { idleMs: 60000, singleTab: true },
      }),
      { code: 'jobs-browser-in-use' }
    );
  }
  assert.deepEqual(calls, ['detach', 'detach']);
});

test('cancellation while checking the live document detaches a reused browser', async (t) => {
  const profileDir = await tempDir(t);
  const controller = new AbortController();
  const checking = gate();
  const response = gate();
  const calls = [];
  const open = async () => ({
    reused: true,
    page: {
      url: () => url,
      evaluate: () => {
        checking.resolve();
        return response.promise;
      },
    },
    detach: async () => calls.push('detach'),
    close: async () => calls.push('close'),
  });
  try {
    const outcome = assert.rejects(
      openJobBrowserSlot(open, { profileDir, signal: controller.signal }),
      { name: 'AbortError' }
    );
    await checking.promise;
    controller.abort();
    await outcome;
    assert.deepEqual(calls, ['detach']);
  } finally {
    response.resolve(false);
  }
});

test('a failed opted-in read detaches the reused browser with other owner tabs', async (t) => {
  const profileDir = await tempDir(t);
  const calls = [];
  const active = {
    url: () => url,
    evaluate: async () => false,
    context: () => ({ pages: () => [active, draft] }),
  };
  const draft = { url: () => 'https://example.test/owner-draft' };
  const open = async () => ({
    reused: true,
    page: active,
    detach: async () => calls.push('detach'),
    close: async () => calls.push('close'),
  });
  const browser = await openJobBrowserSlot(open, {
    profileDir,
    retention: { idleMs: 60000, singleTab: false },
  });
  await browser.close();
  assert.deepEqual(calls, ['detach']);
});

test('a read with retention off preserves a draft opened before cleanup', async (t) => {
  const profileDir = await tempDir(t);
  const calls = [];
  const draft = { url: () => 'about:blank', evaluate: async () => false };
  let busy = false;
  const page = {
    url: () => url,
    evaluate: async () => busy,
    context: () => ({ pages: () => tabs }),
  };
  let tabs = [page];
  const open = async () => ({
    reused: true,
    page,
    detach: async () => calls.push('detach'),
    close: async () => calls.push('close'),
  });
  const read = () => openJobBrowserSlot(open, { profileDir, readOnly: true });
  const first = await read();
  tabs = [page, draft];
  await first.close();
  assert.deepEqual(calls, ['detach']);

  tabs = [page];
  const second = await read();
  busy = true;
  await second.close();
  assert.deepEqual(calls, ['detach', 'detach']);

  busy = false;
  const idle = await read();
  await idle.close();
  assert.deepEqual(calls, ['detach', 'detach', 'close']);
});

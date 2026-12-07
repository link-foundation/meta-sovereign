import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { createVacancyService } from '../../js/src/jobs/service.js';
import { loginKey } from '../../js/src/jobs/login-record.js';
import { openJobProbeBrowser } from './job-browser-probe.mjs';

assert(process.env.DISPLAY, 'Run this focused headed probe with xvfb-run -a.');
const directory = await mkdtemp(path.join(os.tmpdir(), 'ms-hh-login-'));
const store = createMemoryStore();
const launches = [],
  requests = [];
let session;
let detach;
let interruptedNavigation;
let captureDeadline = false;
let expire;
const input = { browserSlot: 'manual', requestId: 'first', durationMs: 60000 };
const service = createVacancyService({
  store,
  storeDir: directory,
  login: {
    setTimer(callback, duration) {
      if (captureDeadline) {
        expire = callback;
      }
      return globalThis.setTimeout(callback, duration);
    },
  },
  openSession: async (options) => {
    assert(options.profileDir.startsWith(`${directory}${path.sep}`));
    session = await openJobProbeBrowser(
      options,
      process.env.E2E_EXECUTABLE_PATH ?? '/opt/google/chrome/chrome',
      launches,
      [
        '--disable-breakpad',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
        '--proxy-server=direct://',
      ],
      (browser) => {
        detach = browser.detach;
      }
    );
    await session.page.context().route('**/*', async (route) => {
      const request = route.request();
      if (
        request.url() !== 'https://hh.ru/account/login' ||
        request.method() !== 'GET'
      ) {
        return route.abort('blockedbyclient');
      }
      requests.push(
        (await request.allHeaders()).cookie?.includes(
          'fixture-session=present'
        ) === true
      );
      if (interruptedNavigation) {
        interruptedNavigation.resolve(route);
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><h1>Synthetic manual login</h1><input name="account"><input name="captchaText">',
      });
    });
    return session;
  },
});
const waitForEnd = async (request, state) => {
  let status;
  for (let i = 0; i < 100; i++) {
    status = await service['login-status'](request);
    if (status.login?.state === state) {
      break;
    }
    await delay(20);
  }
  assert.equal(status.login.state, state);
  assert.equal(status.login.authentication, 'unverified');
  assert.deepEqual(service['login-attention']().attention, []);
  session = null;
};
try {
  assert.equal(
    (await service['login-open'](input)).login.state,
    'browser-open'
  );
  assert.equal(
    await session.page.locator('input[name=account]').inputValue(),
    ''
  );
  // The fixture operator supplies these synthetic values, never the login service.
  await session.page.locator('input[name=account]').fill('synthetic-owner');
  await session.page.locator('input[name=captchaText]').fill('synthetic-human');
  const context = session.page.context();
  await context.addCookies([
    {
      name: 'fixture-session',
      value: 'present',
      url: 'https://hh.ru',
      httpOnly: true,
      secure: true,
      sameSite: 'Strict',
    },
  ]);
  assert.equal((await service['login-close'](input)).login.state, 'closed');
  session = null;
  const second = { ...input, requestId: 'second' };
  assert.equal(
    (await service['login-open'](second)).login.authentication,
    'unverified'
  );
  assert.deepEqual(requests, [false, true]);
  assert.equal(launches.length, 2);
  assert.equal(launches[0].profileDir, launches[1].profileDir);
  assert(
    launches.every(
      (launch) => launch.headless === false && launch.keepSessionCookies
    )
  );
  await session.page.context().newPage();
  await session.page.close();
  await waitForEnd(second, 'closed');
  console.log(
    '[jobs-login-headed]',
    JSON.stringify({
      launches: 2,
      headless: false,
      sessionCookieRetained: true,
      ownerClosed: true,
      authentication: 'unverified',
      providerSubmissions: 0,
      liveProvider: false,
    })
  );
  if (process.env.HH_LOGIN_TERMINATION_CHECK === '1') {
    const crash = { ...input, requestId: 'crash' };
    await service['login-open'](crash);
    const cdp = await session.page.context().newCDPSession(session.page);
    const crashed = session.page.waitForEvent('crash', { timeout: 5000 });
    void cdp.send('Page.crash').catch(() => {});
    await crashed;
    await waitForEnd(crash, 'crashed');
    const disconnect = { ...input, requestId: 'disconnect' };
    await service['login-open'](disconnect);
    await detach();
    await waitForEnd(disconnect, 'disconnected');
    console.log('[jobs-login-headed-termination]', {
      launches: launches.length,
      states: ['closed', 'crashed', 'disconnected'],
      providerSubmissions: 0,
    });
  }
  if (process.env.HH_LOGIN_STARTUP_CLOSE_CHECK === '1') {
    const startup = { ...input, requestId: 'startup-close' };
    interruptedNavigation = Promise.withResolvers();
    const opening = service['login-open'](startup);
    await Promise.race([opening, interruptedNavigation.promise]);
    const page = session.page;
    const remaining = await page.context().newPage();
    await Promise.race([
      page.close({ runBeforeUnload: false }),
      delay(5000, undefined, { ref: false }).then(() => {
        throw new Error('The owned login page did not close.');
      }),
    ]);
    const { login } = await opening;
    assert.equal(login.state, 'closed');
    assert.equal(login.active, false);
    assert.equal(login.authentication, 'unverified');
    assert.deepEqual(service['login-attention']().attention, []);
    assert(session.page.isClosed());
    assert(remaining.isClosed());
    session = null;
    console.log('[jobs-login-headed-startup-close]', {
      state: login.state,
      active: login.active,
      authentication: login.authentication,
      providerSubmissions: 0,
    });
  }
  if (process.env.HH_LOGIN_STARTUP_STOP_CHECK === '1') {
    const startup = { ...input, requestId: 'startup-stop' };
    interruptedNavigation = Promise.withResolvers();
    const opening = assert.rejects(service['login-open'](startup), {
      name: 'AbortError',
    });
    const route = await Promise.race([opening, interruptedNavigation.promise]);
    const page = session.page;
    const stop = service.cancel();
    try {
      await Promise.race([
        Promise.all([opening, stop]),
        delay(3000, undefined, { ref: false }).then(() => {
          throw new Error('Stop was still waiting for the login document.');
        }),
      ]);
      assert.deepEqual(await stop, { stopped: true });
      assert(page.isClosed());
      await waitForEnd(startup, 'cancelled');
      console.log('[jobs-login-headed-startup-stop]', {
        state: 'cancelled',
        authentication: 'unverified',
        pageClosed: true,
        providerSubmissions: 0,
      });
    } finally {
      await route.abort().catch(() => {});
      await Promise.allSettled([opening, stop]);
    }
  }
  if (process.env.HH_LOGIN_STARTUP_EXPIRY_CHECK === '1') {
    const startup = { ...input, requestId: 'startup-expiry' };
    captureDeadline = true;
    interruptedNavigation = Promise.withResolvers();
    const opening = service['login-open'](startup);
    const route = await Promise.race([opening, interruptedNavigation.promise]);
    const page = session.page;
    try {
      expire();
      const { login } = await Promise.race([
        opening,
        delay(3000, undefined, { ref: false }).then(() => {
          throw new Error('Expiry was still waiting for the login document.');
        }),
      ]);
      assert.equal(login.state, 'expired');
      assert.equal(login.active, false);
      assert(page.isClosed());
      await waitForEnd(startup, 'expired');
      console.log('[jobs-login-headed-startup-expiry]', {
        state: login.state,
        active: login.active,
        authentication: login.authentication,
        providerSubmissions: 0,
      });
    } finally {
      await route.abort().catch(() => {});
      await Promise.allSettled([opening]);
    }
  }
  if (process.env.HH_LOGIN_STALE_CLOSE_CHECK === '1') {
    const previous = { ...input, requestId: 'stale-close' };
    const replacement = { ...input, requestId: 'replacement' };
    await service['login-open'](previous);
    const originalPage = session.page;
    const captured = Promise.withResolvers();
    const resume = Promise.withResolvers();
    const get = store.get.bind(store);
    let pause = true;
    store.get = async (id) => {
      const row = await get(id);
      if (pause && id === loginKey(previous.requestId)) {
        pause = false;
        captured.resolve();
        await resume.promise;
      }
      return row;
    };
    const pending = service['login-close']({ browserSlot: input.browserSlot });
    const setup = async () => {
      await Promise.race([
        captured.promise,
        delay(3000, undefined, { ref: false }).then(() => {
          throw new Error('The previous receipt was not read.');
        }),
      ]);
      await service['login-close'](previous);
      await service['login-open'](replacement);
      await session.page.locator('input[name="account"]').fill('fixture-draft');
    };
    try {
      await setup();
    } finally {
      resume.resolve();
      await pending.catch(() => {});
      store.get = get;
    }

    const { login: receipt } = await pending;
    const { login: current } = await service['login-status'](replacement);
    console.log('[jobs-login-headed-stale-close]', {
      requested: previous.requestId,
      acknowledged: receipt.requestId,
      priorPageClosed: originalPage.isClosed(),
      replacementState: current.state,
      replacementPageClosed: session.page.isClosed(),
      providerSubmissions: 0,
    });
    assert.equal(receipt.requestId, previous.requestId);
    assert.equal(receipt.state, 'closed');
    assert(originalPage.isClosed());
    assert.equal(current.state, 'browser-open');
    assert(!session.page.isClosed());
    assert.equal(
      await session.page.locator('input[name="account"]').inputValue(),
      'fixture-draft'
    );
    await service['login-close'](replacement);
    assert(session.page.isClosed());
    session = null;
  }
} finally {
  try {
    await service.stop();
    await session?.close();
  } finally {
    await store.close?.();
    await rm(directory, { recursive: true, force: true });
  }
}

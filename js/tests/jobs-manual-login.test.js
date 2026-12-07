import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { createVacancyService } from '../src/jobs/service.js';
import { saveBrowserPolicy } from '../src/browser/policy.js';
import { jobBrowserProfile } from '../src/jobs/browser-profile.js';
import { loginKey, loginResult } from '../src/jobs/login-record.js';
import {
  jobLoginFixture,
  jobLoginInput,
} from '../../experiments/issue-56/job-login-fixture.mjs';

const fixture = (t) => {
  const f = jobLoginFixture();
  t.after(() => f.service.stop());
  return f;
};
const input = jobLoginInput();
const deferred = () => Promise.withResolvers();

for (const state of ['crashed', 'disconnected']) {
  test(
    `manual login preserves the browser ${state} event when both browser and page report closure`,
    { timeout: 5000 },
    async (t) => {
      const f = fixture(t);
      await f.service['login-open'](input);
      if (state === 'disconnected') {
        f.closeNativePage();
      }
      if (state === 'crashed') {
        f.page.emit('crash');
      } else {
        f.context.emit('disconnected');
      }
      assert.deepEqual(f.service['login-attention']().attention, []);
      if (state === 'crashed') {
        f.closeNativePage();
      }
      const result = await f.wait(state);
      assert.equal(result.login.active, false);
      assert.equal(result.login.authentication, 'unverified');
      assert.deepEqual(await f.service['login-open'](input), result);
      assert.equal(f.calls.launches.length, 1);
      assert.equal(f.calls.closes, 1);
      assert.equal(f.page.listenerCount('close'), 0);
      assert.equal(f.page.listenerCount('crash'), 0);
      assert.equal(f.context.listenerCount('disconnected'), 0);
    }
  );

  test(
    `manual login records a browser ${state} event that interrupts navigation`,
    { timeout: 5000 },
    async (t) => {
      const f = fixture(t);
      f.beforeNavigation(() => {
        if (state === 'crashed') {
          f.page.emit('crash');
          throw new Error('navigation interrupted');
        }
        f.closeNativePage();
        setTimeout(() => f.context.emit('disconnected'), 10);
        throw new Error('navigation interrupted');
      });
      const result = await f.service['login-open'](input);
      assert.equal(result.login.state, state);
      assert.equal(result.login.active, false);
      assert.equal(result.login.authentication, 'unverified');
      assert.deepEqual(await f.service['login-open'](input), result);
      assert.deepEqual(f.service['login-attention']().attention, []);
      assert.equal(f.calls.closes, 1);
      assert.equal(f.page.listenerCount('close'), 0);
      assert.equal(f.context.listenerCount('disconnected'), 0);
    }
  );
}

test(
  'manual login refuses an unready Browser Commander navigation result',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    f.beforeNavigation(() => ({
      navigated: false,
      verified: false,
      status: 'interrupted',
      reason: 'private URL and session data',
    }));
    await assert.rejects(f.service['login-open'](input), {
      code: 'jobs-login-navigation',
    });
    const result = await f.service['login-status'](input);
    assert.equal(result.login.state, 'failed');
    assert.equal(result.login.active, false);
    assert.equal(result.login.authentication, 'unverified');
    assert.doesNotMatch(JSON.stringify(result), /private URL/u);
    assert.equal(f.calls.closes, 1);
    assert.deepEqual(f.service['login-attention']().attention, []);
  }
);

test(
  'manual login does not publish an active window after a crash during acknowledgement',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const key = loginKey(input.requestId);
    const entered = deferred();
    const release = deferred();
    f.store.flush = async () => {
      if ((await f.store.get(key))?.state === 'browser-open') {
        f.page.emit('crash');
        entered.resolve();
        await release.promise;
      }
    };
    const opening = f.service['login-open'](input);
    await entered.promise;
    try {
      assert.equal(
        (await f.service['login-status'](input)).login.state,
        'opening'
      );
    } finally {
      release.resolve();
    }
    const result = await opening;
    assert.equal(result.login.state, 'crashed');
    assert.equal(result.login.active, false);
    assert.equal(f.calls.closes, 1);
    assert.deepEqual(f.service['login-attention']().attention, []);
  }
);

test(
  'Stop interrupts pending manual login navigation and clears the browser owner',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const entered = deferred();
    const release = deferred();
    f.beforeNavigation(async ({ signal }) => {
      entered.resolve(signal);
      await release.promise;
      signal?.throwIfAborted();
    });
    const opening = assert.rejects(f.service['login-open'](input), {
      name: 'AbortError',
    });
    const signal = await entered.promise;
    const stopping = f.service.cancel();
    try {
      await nextTurn();
      assert.equal(signal?.aborted, true);
      assert.equal(f.calls.closes, 0);
    } finally {
      release.resolve();
      await Promise.allSettled([opening, stopping]);
    }
    await opening;
    assert.deepEqual(await stopping, { stopped: true });
    assert.equal(f.calls.closes, 1);
    const { login } = await f.service['login-status'](input);
    assert.equal(login.state, 'cancelled');
    assert.equal(login.active, false);
    assert.equal(login.authentication, 'unverified');
    assert.deepEqual(f.service['login-attention']().attention, []);
  }
);

test(
  'manual HH login opens only the fixed visible page in the shared workspace slot',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const { login } = await f.service['login-open'](input);
    assert.equal(login.state, 'browser-open');
    assert.equal(login.active, true);
    assert.equal(login.manual, true);
    assert.equal(login.authentication, 'unverified');
    assert.equal(
      Date.parse(login.expiresAt) - Date.parse(login.startedAt),
      1800000
    );
    assert.equal(f.calls.launches.length, 1);
    assert.equal(f.calls.navigations.length, 1);
    const { signal, ...navigation } = f.calls.navigations[0];
    assert.deepEqual(navigation, {
      url: 'https://hh.ru/account/login',
      waitUntil: 'domcontentloaded',
      timeout: 30000,
    });
    const opened = f.calls.launches[0];
    assert.equal(signal, opened.signal);
    assert.equal(opened.headless, false);
    assert.equal(opened.platform, 'hh');
    assert.equal(opened.useCase, 'jobs');
    assert.equal(opened.slot, input.browserSlot);
    assert.match(
      opened.profileDir,
      /browser-profiles[/\\]hh[/\\]slots[/\\]account-two$/u
    );
    assert.equal(f.page.listenerCount('close'), 1);
  }
);

test(
  'manual login reserves all job readers and application review across service instances',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    const other = createVacancyService(f.options);
    t.after(() => other.stop());
    for (const service of [f.service, other]) {
      for (const operation of ['resumes', 'search', 'application-open']) {
        await assert.rejects(
          service[operation]({
            requestId: 'other',
            url:
              operation === 'search'
                ? 'https://hh.ru/search/vacancy?text=Python'
                : 'https://hh.ru/vacancy/123',
            browserSlot: 'another',
          }),
          { code: 'jobs-busy' }
        );
      }
    }
    assert.equal(f.calls.launches.length, 1);
    assert.equal((await other['login-status'](input)).login.active, true);
  }
);

test(
  'repeated manual login IDs recover receipts and never reopen after close',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const first = await f.service['login-open'](input);
    assert.deepEqual(await f.service['login-open'](input), first);
    await assert.rejects(
      f.service['login-open']({ ...input, durationMs: 1000 }),
      { code: 'jobs-login-conflict' }
    );
    await assert.rejects(
      f.service['login-status']({ ...input, browserSlot: 'another' }),
      { code: 'jobs-login-state' }
    );
    assert.equal((await f.service['login-close'](input)).login.state, 'closed');
    assert.equal((await f.service['login-open'](input)).login.state, 'closed');
    assert.equal(f.calls.launches.length, 1);
    assert.equal(f.calls.closes, 1);
    assert.equal(f.timers.size, 0);
    assert.equal(f.page.listenerCount('close'), 0);
  }
);

test(
  'a delayed close for a completed manual login leaves the next request open',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const next = { ...input, requestId: 'replacement-login' };
    const client = createVacancyService(f.options);
    await f.service['login-open'](input);
    const get = f.store.get.bind(f.store);
    const entered = deferred();
    const release = deferred();
    let pause = true;
    f.store.get = async (id) => {
      const row = await get(id);
      if (pause && id === loginKey(input.requestId)) {
        pause = false;
        entered.resolve();
        await release.promise;
      }
      return row;
    };

    const stale = client['login-close']({ browserSlot: input.browserSlot });
    t.after(() => stale.catch(() => {}));
    try {
      await entered.promise;
      await f.service['login-close'](input);
      await f.service['login-open'](next);
    } finally {
      release.resolve();
    }

    const prior = await stale;
    const current = await f.service['login-status'](next);
    assert.equal(prior.login.requestId, input.requestId);
    assert.equal(prior.login.state, 'closed');
    assert.equal(current.login.state, 'browser-open');
    assert.equal(f.calls.closes, 1);
    assert.equal(
      f.service['login-attention']().attention[0].requestId,
      next.requestId
    );
  }
);

test(
  'an explicit handoff retains the sign-in browser without claiming authentication',
  { timeout: 5000 },
  async (t) => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-'));
    const f = jobLoginFixture({ storeDir });
    t.after(async () => {
      await f.service.stop();
      await rm(storeDir, { recursive: true, force: true });
    });
    const configured = {
      ...input,
      keepBrowserOpen: true,
      browserIdleTimeout: 2,
    };
    const { login } = await f.service['login-open'](configured);
    assert.equal(f.calls.launches[0].persistent, true);
    assert.equal(f.calls.launches[0].idleMs, 120000);
    assert.equal(login.canRetainBrowser, true);
    assert.equal(f.calls.detaches, 0);
    await assert.rejects(
      f.service['login-release']({ browserSlot: input.browserSlot }),
      {
        code: 'jobs-login-input',
      }
    );
    await assert.rejects(
      f.service['login-release']({ ...input, requestId: 'stale-handoff' }),
      {
        code: 'jobs-login-handoff',
      }
    );

    await assert.rejects(f.service['login-release'](input), {
      code: 'jobs-login-handoff-page',
    });
    assert.equal(f.calls.detaches, 0);
    f.returnToVacancies();
    f.page.evaluate = async () => true;
    await assert.rejects(f.service['login-release'](input), {
      code: 'jobs-login-handoff-page',
    });
    f.page.evaluate = async () => false;

    const ended = await f.service['login-release'](input);
    assert.equal(ended.login.state, 'retained');
    assert.equal(ended.login.active, false);
    assert.equal(ended.login.authentication, 'unverified');
    assert.equal(ended.login.retainedIdleTimeoutMs, 120000);
    assert.equal(f.calls.detaches, 1);
    assert.equal(f.calls.closes, 0);
    assert.equal(f.page.isClosed(), false);
    assert.deepEqual(f.service['login-attention']().attention, []);
    assert.deepEqual(await f.service['login-release'](input), ended);
    assert.deepEqual(await f.service['login-open'](configured), ended);
    await f.service.cancel();
    assert.equal(f.calls.detaches, 1);
    assert.equal(f.calls.closes, 0);
  }
);

test(
  'sign-in handoff reports the effective idle interval of an existing browser',
  { timeout: 5000 },
  async (t) => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-'));
    const f = jobLoginFixture({ storeDir });
    t.after(async () => {
      await f.service.stop();
      await rm(storeDir, { recursive: true, force: true });
    });
    const profileDir = await jobBrowserProfile({
      storeDir,
      browserSlot: input.browserSlot,
    });
    await mkdir(profileDir, { recursive: true });
    await writeFile(
      path.join(profileDir, '.browser-commander-session.json'),
      JSON.stringify({ idleTimeoutMs: 90000 })
    );
    const configured = {
      ...input,
      keepBrowserOpen: true,
      browserIdleTimeout: 1,
    };
    const { login } = await f.service['login-open'](configured);
    assert.equal(f.calls.launches[0].idleMs, 90000);
    assert.equal(login.browserIdleTimeoutMs, 90000);
    f.returnToVacancies();
    const ended = await f.service['login-release'](input);
    assert.equal(ended.login.retainedIdleTimeoutMs, 90000);
    assert.deepEqual(await f.service['login-open'](configured), ended);
  }
);

test(
  'an unconfirmed browser handoff preserves the slot until Close',
  { timeout: 5000 },
  async (t) => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-'));
    const f = jobLoginFixture({ storeDir });
    t.after(async () => {
      await f.service.stop();
      await rm(storeDir, { recursive: true, force: true });
    });
    await f.service['login-open']({ ...input, keepBrowserOpen: true });
    f.returnToVacancies();
    f.beforeDetach(() => {
      throw new Error('injected detach refusal');
    });
    await assert.rejects(f.service['login-release'](input), {
      code: 'jobs-login-handoff',
    });
    const { login } = await f.service['login-status'](input);
    assert.equal(login.state, 'handoff-failed');
    assert.equal(login.active, true);
    assert.equal(login.canRetainBrowser, undefined);
    await assert.rejects(f.service.resumes({}), { code: 'jobs-busy' });
    assert.equal((await f.service['login-close'](input)).login.state, 'closed');
    assert.equal(f.calls.closes, 1);
    assert.equal(f.calls.detaches, 1);
  }
);

test(
  'an unacknowledged retained receipt can be saved without detaching twice',
  { timeout: 5000 },
  async (t) => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-'));
    const f = jobLoginFixture({ storeDir });
    t.after(async () => {
      await f.service.stop();
      await rm(storeDir, { recursive: true, force: true });
    });
    await f.service['login-open']({ ...input, keepBrowserOpen: true });
    f.returnToVacancies();
    f.store.flush = async () => {
      throw new Error('injected disk write refusal');
    };
    try {
      await assert.rejects(f.service['login-release'](input));
      const { login } = await f.service['login-status'](input);
      assert.equal(login.state, 'handoff-failed');
      assert.equal(login.canRetainBrowser, undefined);
      assert.equal(f.calls.detaches, 1);
    } finally {
      f.store.flush = async () => {};
    }
    const { login } = await f.service['login-close'](input);
    assert.equal(login.state, 'retained');
    assert.equal(f.calls.closes, 0);
    assert.equal(f.calls.detaches, 1);
  }
);

test(
  'manual login attention focuses only the exact current workspace owner',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const other = createVacancyService(f.options);
    const isolated = fixture(t);
    assert.deepEqual(other['login-attention'](), { ok: true, attention: [] });
    await f.service['login-open'](input);
    const {
      attention: [notice],
    } = other['login-attention']();
    assert.deepEqual(notice, {
      id: notice.id,
      kind: 'hh-manual-login',
      requestId: input.requestId,
      browserSlot: input.browserSlot,
      startedAt: '2026-11-17T17:00:00.000Z',
      expiresAt: '2026-11-17T17:30:00.000Z',
      focusAvailable: true,
    });
    assert.match(notice.id, /^[\da-f-]{36}$/u);
    for (const change of [
      { id: 'stale' },
      { requestId: 'another' },
      { browserSlot: 'other-slot' },
    ]) {
      await assert.rejects(
        other['login-attention-focus']({ ...notice, ...change }),
        {
          code: 'jobs-attention-ended',
        }
      );
    }
    await assert.rejects(isolated.service['login-attention-focus'](notice), {
      code: 'jobs-attention-ended',
    });
    const previous = await f.service['login-status'](input);
    assert.deepEqual(await other['login-attention-focus'](notice), {
      ok: true,
    });
    assert.deepEqual(await f.service['login-status'](input), previous);
    assert.equal(f.calls.focuses, 1);
    assert.equal(f.calls.launches.length, 1);
    assert.equal(f.calls.navigations.length, 1);

    f.closeNativePage();
    assert.deepEqual(other['login-attention']().attention, []);
    await f.wait('closed');
    await f.service['login-open']({ ...input, requestId: 'second-owner' });
    assert.notEqual(other['login-attention']().attention[0].id, notice.id);
    await assert.rejects(other['login-attention-focus'](notice), {
      code: 'jobs-attention-ended',
    });
    assert.equal(f.calls.focuses, 1);
  }
);

test(
  'manual login attention refuses focus after deadline or during unconfirmed closure',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open']({ ...input, durationMs: 1000 });
    const {
      attention: [notice],
    } = f.service['login-attention']();
    f.advance(1000);
    assert.deepEqual(f.service['login-attention']().attention, []);
    await assert.rejects(f.service['login-attention-focus'](notice), {
      code: 'jobs-attention-ended',
    });
    await f.service['login-close'](input);
    const next = { ...input, requestId: 'closing-owner' };
    await f.service['login-open'](next);
    const other = f.service['login-attention']().attention[0];
    const entered = deferred(),
      release = deferred();
    f.beforeClose(async () => {
      entered.resolve();
      await release.promise;
      throw new Error('unconfirmed close');
    });
    const closing = f.service['login-close'](next);
    const rejected = assert.rejects(closing, { code: 'jobs-login-close' });
    try {
      await entered.promise;
      assert.deepEqual(f.service['login-attention']().attention, []);
      await assert.rejects(f.service['login-attention-focus'](other), {
        code: 'jobs-attention-ended',
      });
    } finally {
      release.resolve();
      await rejected;
      f.beforeClose(null);
    }
    assert.equal(
      (await f.service['login-status'](next)).login.state,
      'close-failed'
    );
    assert.deepEqual(f.service['login-attention']().attention, []);
    assert.equal(f.calls.focuses, 0);
  }
);

test(
  'manual login notices survive a focus capability gap and disappear if the window closes during startup',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    delete f.page.bringToFront;
    await f.service['login-open'](input);
    const {
      attention: [notice],
    } = f.service['login-attention']();
    assert.equal(notice.focusAvailable, false);
    await assert.rejects(f.service['login-attention-focus'](notice), {
      code: 'jobs-attention-focus-unavailable',
    });
    await f.service['login-close'](input);
    f.beforeNavigation(f.closeNativePage);
    const startup = { ...input, requestId: 'closed-at-startup' };
    await f.service['login-open'](startup);
    assert.deepEqual(f.service['login-attention']().attention, []);
    assert.equal(
      (await f.wait('closed', startup)).login.authentication,
      'unverified'
    );
  }
);

test(
  'manual login respects saved headless policy and accepts an explicit visible override',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await saveBrowserPolicy(f.store, {
      scope: 'slot',
      key: 'hh/account-two',
      headless: true,
    });
    await assert.rejects(f.service['login-open'](input), {
      code: 'jobs-login-visible',
    });
    assert.equal(f.calls.launches.length, 0);
    assert.equal(await f.store.get(loginKey(input.requestId)), null);
    await f.service['login-open']({ ...input, headless: false });
    assert.equal(f.calls.launches[0].headless, false);
  }
);

test(
  'manual login rejects unbounded or invalid inputs before browser launch',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    for (const change of [
      { durationMs: 0 },
      { durationMs: 1800001 },
      { durationMs: Infinity },
      { durationMs: '1000' },
      { requestId: '../secret' },
      { browserSlot: '../secret' },
      { headless: 'false' },
    ]) {
      await assert.rejects(f.service['login-open']({ ...input, ...change }));
    }
    assert.equal(f.calls.launches.length, 0);
  }
);

test(
  'manual login deadline closes the actual named slot and never claims authentication',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open']({ ...input, durationMs: 1000 });
    const timer = [...f.timers.values()][0];
    assert.equal(timer.duration, 1000);
    f.advance(1000);
    timer.callback();
    const { login } = await f.wait('expired');
    assert.equal(login.active, false);
    assert.equal(login.authentication, 'unverified');
    assert.equal(f.calls.closes, 1);
    assert.equal(f.timers.size, 0);
  }
);

for (const stage of ['launch', 'navigation']) {
  test(
    `manual login expires during pending ${stage}`,
    { timeout: 5000 },
    async (t) => {
      const f = fixture(t);
      const entered = deferred();
      const release = deferred();
      const hold = async ({ signal }) => {
        entered.resolve(signal);
        await release.promise;
      };
      if (stage === 'launch') {
        f.beforeLaunch(hold);
      } else {
        f.beforeNavigation(hold);
      }
      const options = { ...input, durationMs: 1000 };
      const opening = f.service['login-open'](options);
      try {
        const signal = await entered.promise;
        const [timer] = f.timers.values();
        assert.equal(timer?.duration, 1000);
        f.advance(1000);
        timer.callback();
        assert.equal(signal.aborted, true);
        assert.deepEqual(f.service['login-attention']().attention, []);
      } finally {
        release.resolve();
        await Promise.allSettled([opening]);
      }
      const { login } = await opening;
      assert.equal(login.state, 'expired');
      assert.equal(login.active, false);
      assert.equal(login.authentication, 'unverified');
      assert.deepEqual(await f.service['login-open'](options), { login });
      assert.equal(f.calls.navigations.length, stage === 'launch' ? 0 : 1);
      assert.equal(f.calls.closes, 1);
      assert.equal(f.timers.size, 0);
    }
  );
}

test(
  'manually closing the native login page drains its browser and releases ownership',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    f.page.emit('close');
    await f.wait('closed');
    assert.equal(f.calls.closes, 1);
    assert.equal(f.page.listenerCount('close'), 0);
    await f.service['login-open']({ ...input, requestId: 'new-window' });
    assert.equal(f.calls.launches.length, 2);
  }
);

test(
  'failed manual browser closure retains its owner until explicit successful close',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    f.beforeClose(() => {
      throw new Error('private cookie password URL');
    });
    await assert.rejects(f.service['login-close'](input), {
      code: 'jobs-login-close',
    });
    const status = await f.service['login-status'](input);
    assert.equal(status.login.state, 'close-failed');
    assert.equal(status.login.active, true);
    assert.doesNotMatch(JSON.stringify(status), /cookie|password|URL/u);
    await assert.rejects(f.service.resumes({}), { code: 'jobs-busy' });
    f.beforeClose(null);
    assert.equal((await f.service['login-close'](input)).login.active, false);
    assert.equal(f.calls.closes, 2);
  }
);

test(
  'an unconfirmed sign-in closure holds the profile lease until its retry succeeds',
  { timeout: 5000 },
  async () => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-'));
    const profileDir = await jobBrowserProfile({
      storeDir,
      browserSlot: input.browserSlot,
    });
    await mkdir(profileDir, { recursive: true });
    await writeFile(
      path.join(profileDir, '.browser-commander-session.json'),
      '{}'
    );
    const owner = jobLoginFixture({ storeDir });
    const other = jobLoginFixture({ storeDir });
    try {
      await owner.service['login-open'](input);
      owner.beforeClose(() => {
        throw new Error('injected close refusal');
      });
      await assert.rejects(owner.service['login-close'](input), {
        code: 'jobs-login-close',
      });
      await assert.rejects(other.service['login-open'](input), {
        code: 'jobs-busy',
      });
      assert.equal(other.calls.launches.length, 0);

      owner.beforeClose(null);
      assert.equal(
        (await owner.service['login-close'](input)).login.state,
        'closed'
      );
      assert.equal(owner.calls.closes, 2);
      const next = { ...input, requestId: 'other-owner' };
      assert.equal(
        (await other.service['login-open'](next)).login.active,
        true
      );
      assert.equal(other.calls.launches.length, 1);
    } finally {
      owner.beforeClose(null);
      await Promise.allSettled([owner.service.stop(), other.service.stop()]);
      await rm(storeDir, { recursive: true, force: true });
    }
  }
);

test(
  'manual sign-in refuses a retained headless browser without navigating or closing it',
  { timeout: 5000 },
  async () => {
    const storeDir = await mkdtemp(path.join(os.tmpdir(), 'job-sign-in-mode-'));
    const profileDir = await jobBrowserProfile({
      storeDir,
      browserSlot: input.browserSlot,
    });
    await mkdir(profileDir, { recursive: true });
    await writeFile(
      path.join(profileDir, '.browser-commander-session.json'),
      JSON.stringify({ idleTimeoutMs: 60000 })
    );
    const f = jobLoginFixture({ storeDir });
    f.page.url = () => 'about:blank';
    f.page.evaluate = async () => false;
    let detaches = 0;
    const service = createVacancyService({
      ...f.options,
      openSession: async (options) => ({
        ...(await f.options.openSession(options)),
        reused: true,
        policy: { headless: true },
        detach: async () => {
          detaches++;
        },
      }),
    });
    try {
      await assert.rejects(service['login-open'](input), {
        code: 'jobs-login-retained-headless',
      });
      assert.equal(f.calls.launches[0].headless, false);
      assert.equal(f.calls.launches[0].idleMs, 60000);
      assert.equal(f.calls.navigations.length, 0);
      assert.equal(f.calls.closes, 0);
      assert.equal(detaches, 1);
      const { login } = await service['login-status'](input);
      assert.equal(login.state, 'failed');
      assert.equal(login.code, 'jobs-login-retained-headless');
      assert.equal(login.active, false);
      assert.equal(login.authentication, 'unverified');
      assert.deepEqual(service['login-attention']().attention, []);
    } finally {
      await service.stop();
      await rm(storeDir, { recursive: true, force: true });
    }
  }
);

test(
  'failed manual login navigation closes its issued session and permits a new request',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    f.beforeNavigation(() => {
      throw new Error('synthetic native refusal');
    });
    await assert.rejects(
      f.service['login-open'](input),
      /synthetic native refusal/u
    );
    assert.equal(
      (await f.service['login-status'](input)).login.state,
      'failed'
    );
    assert.equal(f.calls.closes, 1);
    f.beforeNavigation(null);
    await f.service['login-open']({ ...input, requestId: 'second' });
    assert.equal(f.calls.launches.length, 2);
  }
);

test(
  'Stop during a manual login launch waits for and closes the issued session',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const entered = deferred(),
      release = deferred();
    f.beforeLaunch(async () => {
      entered.resolve();
      await release.promise;
    });
    const opening = f.service['login-open'](input);
    const result = Promise.allSettled([opening]);
    await entered.promise;
    let finished = false;
    const stop = f.service.cancel().then(() => {
      finished = true;
    });
    await Promise.resolve();
    assert.equal(finished, false);
    await assert.rejects(f.service.resumes({}), { code: 'jobs-busy' });
    release.resolve();
    await stop;
    assert.equal((await result)[0].status, 'rejected');
    assert.equal(f.calls.closes, 1);
    assert.equal(f.calls.navigations.length, 0);
    assert.equal(
      (await f.service['login-status'](input)).login.state,
      'cancelled'
    );
  }
);

test(
  'shutdown waits for manual browser closure and refuses later login admission',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    const entered = deferred(),
      release = deferred();
    f.beforeClose(async () => {
      entered.resolve();
      await release.promise;
    });
    let finished = false;
    const stopping = f.service.stop().then(() => {
      finished = true;
    });
    await entered.promise;
    assert.equal(finished, false);
    await assert.rejects(
      f.service['login-open']({ ...input, requestId: 'late' }),
      { code: 'jobs-stopped' }
    );
    release.resolve();
    await stopping;
    assert.equal(
      (await f.service['login-status'](input)).login.state,
      'cancelled'
    );
  }
);

test(
  'saved interrupted login receipts and readonly status never launch a replacement',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    const saved = globalThis.structuredClone(
      await f.store.get(loginKey(input.requestId))
    );
    await f.service['login-close'](input);
    await f.store.put(saved);
    const status = await f.service['login-status'](input);
    assert.equal(status.login.state, 'interrupted');
    assert.equal(status.login.active, false);
    assert.deepEqual(await f.service['login-open'](input), status);
    assert.equal(f.calls.launches.length, 1);
    assert.equal((await f.store.get(saved.id)).state, 'browser-open');
  }
);

test(
  'unacknowledged close receipts keep ownership without closing the browser twice',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    let fail = true;
    f.store.flush = async () => {
      if (fail) {
        throw new Error('disk unavailable');
      }
    };
    await assert.rejects(f.service['login-close'](input));
    await assert.rejects(f.service.resumes({}), { code: 'jobs-busy' });
    assert.equal(f.calls.closes, 1);
    fail = false;
    await f.service['login-close'](input);
    assert.equal(f.calls.closes, 1);
    assert.equal(
      (await f.service['login-status'](input)).login.state,
      'closed'
    );
  }
);

test(
  'Stop from another workspace service drains the actual manual login owner',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['login-open'](input);
    const other = createVacancyService(f.options);
    t.after(() => other.stop());
    const entered = deferred(),
      release = deferred();
    f.beforeClose(async () => {
      entered.resolve();
      await release.promise;
    });
    let finished = false;
    const stopping = other.cancel().then(() => {
      finished = true;
    });
    // Allow the current implementation to expose an incorrect early Stop receipt.
    await new Promise((resolve) => globalThis.setImmediate(resolve));
    if (finished) {
      release.resolve();
      assert.fail('Stop acknowledged before the held login owner was drained.');
    }
    await entered.promise;
    release.resolve();
    await stopping;
    assert.equal(f.calls.closes, 1);
    assert.equal(
      (await f.service['login-status'](input)).login.state,
      'cancelled'
    );
  }
);

test(
  'failed admission writes release ownership when no browser was issued',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    f.store.flush = async () => {
      throw new Error('synthetic admission failure');
    };
    await assert.rejects(f.service['login-open'](input));
    assert.equal(f.calls.launches.length, 0);
    f.store.flush = async () => {};
    await f.service['login-open']({ ...input, requestId: 'after-admission' });
    assert.equal(f.calls.launches.length, 1);
  }
);

test(
  'manual login receipts reject forged authentication and inconsistent activity states',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    const { login } = await f.service['login-open'](input);
    for (const change of [
      { authentication: 'verified' },
      { active: false },
      { state: 'closed' },
      { version: 2 },
      { expiresAt: login.startedAt },
    ]) {
      assert.throws(() => loginResult({ ...login, ...change }), {
        code: 'jobs-login-state',
      });
    }
  }
);

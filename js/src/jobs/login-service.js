import { setTimeout as delay } from 'node:timers/promises';
import { resolveBrowserPolicy } from '../browser/policy.js';
import { saveAcknowledgedRecord } from '../storage/acknowledged-record.js';
import { jobsFailure } from './options.js';
import { bindAttentionPage } from '../automation/attention-foreground.js';
import { canReturnToJobRead } from './browser-slot-owner.js';
import {
  loginIdentity,
  loginKey,
  loginLatestKey,
  loginOptions,
  loginResult,
} from './login-record.js';

const owners = new WeakMap();
const PAGE_CLOSE_GRACE_MS = 100;
export const jobLoginOwned = (store) => owners.has(store);
const traceLogin = (state) => {
  if (process.env.MS_JOBS_BROWSER_DEBUG === '1') {
    console.error({ event: 'jobs-manual-login', state });
  }
};

/** A held visible profile, with no credential/DOM reads or automated input. */
class JobLogin {
  constructor({
    store,
    openSession,
    run,
    now = Date.now,
    setTimer = globalThis.setTimeout,
    clearTimer = globalThis.clearTimeout,
    trace = traceLogin,
  }) {
    Object.assign(this, {
      store,
      openSession,
      run,
      now,
      setTimer,
      clearTimer,
      trace,
    });
  }
  async status(input = {}) {
    const identity = loginIdentity(input);
    identity.requestId ??= (
      await this.store.get(loginLatestKey(identity.browserSlot))
    )?.requestId;
    if (!identity.requestId) {
      return { login: null };
    }
    const key = loginKey(identity.requestId);
    const result = loginResult(await this.store.get(key), identity);
    if (!result.login?.active) {
      return result;
    }
    const current = owners.get(this.store)?.current;
    if (current?.record.requestId !== identity.requestId) {
      // The first read may have captured the active receipt before its owner ended.
      const saved = loginResult(await this.store.get(key), identity);
      if (!saved.login?.active) {
        return saved;
      }
      return {
        login: {
          ...saved.login,
          active: false,
          state: 'interrupted',
          code: 'jobs-login-interrupted',
        },
      };
    }
    if (
      result.login.state === 'browser-open' &&
      current.browserEnded === 'retained'
    ) {
      return loginResult(
        {
          ...result.login,
          state: 'handoff-failed',
          code: 'jobs-login-handoff',
          canRetainBrowser: false,
        },
        identity
      );
    }
    if (result.login.state === 'browser-open' && !current.notice) {
      return loginResult(
        {
          ...result.login,
          state: 'opening',
          canRetainBrowser: false,
        },
        identity
      );
    }
    return result;
  }
  currentNotice() {
    const current = this.current;
    if (
      !current?.notice ||
      current.record.state !== 'browser-open' ||
      this.stopped ||
      this.closing ||
      this.finishing ||
      current.terminalEvent ||
      current.browserEnded ||
      current.browser.page.isClosed?.() ||
      Date.parse(current.notice.expiresAt) <= this.now()
    ) {
      return null;
    }
    const { page } = current.browser;
    return bindAttentionPage(
      {
        ...current.notice,
        focusAvailable: typeof page.bringToFront === 'function',
      },
      page
    );
  }
  attention() {
    const notice = owners.get(this.store)?.currentNotice();
    return { ok: true, attention: notice ? [notice] : [] };
  }
  async focus({ id, requestId, browserSlot } = {}) {
    const owner = owners.get(this.store);
    const notice = owner?.currentNotice();
    if (
      !notice ||
      notice.id !== id ||
      notice.requestId !== requestId ||
      notice.browserSlot !== browserSlot
    ) {
      throw jobsFailure(
        'attention-ended',
        'That HeadHunter login window has ended.'
      );
    }
    if (!notice.focusAvailable) {
      throw jobsFailure(
        'attention-focus-unavailable',
        'This browser cannot be focused.'
      );
    }
    await owner.current.browser.page.bringToFront();
    return { ok: true };
  }
  async save(change) {
    const current = this.current;
    const next = { ...current.record, ...change };
    loginResult(next);
    await saveAcknowledgedRecord(this.store, next);
    current.record = next;
    this.trace(next.state);
  }
  start(input) {
    if (this.stopped) {
      return Promise.reject(
        jobsFailure('stopped', 'Login control has stopped.')
      );
    }
    if (this.task || this.closing) {
      return Promise.reject(
        jobsFailure('busy', 'A login operation is in progress.')
      );
    }
    const controller = new AbortController();
    const task = this.run((signal) =>
      this.open(input, globalThis.AbortSignal.any([signal, controller.signal]))
    );
    this.task = task;
    this.controller = controller;
    const clear = () => {
      if (this.task === task) {
        this.task = null;
        this.controller = null;
      }
    };
    task.then(clear, clear);
    return task;
  }
  async open(input, workspaceSignal) {
    const options = loginOptions(input);
    const id = loginKey(options.requestId);
    const previous = await this.store.get(id);
    if (previous) {
      if (previous.signature !== JSON.stringify(options)) {
        throw jobsFailure(
          'login-conflict',
          'This login ID has different settings.'
        );
      }
      return this.status(options);
    }
    if (owners.has(this.store)) {
      throw jobsFailure('busy', 'A manual login owns this workspace.');
    }
    const policy = await resolveBrowserPolicy(this.store, {
      ...options,
      platform: 'hh',
      slot: options.browserSlot,
    });
    if (policy.headless) {
      throw jobsFailure(
        'login-visible',
        'Manual login needs a visible browser.'
      );
    }
    workspaceSignal.throwIfAborted();
    const started = this.now();
    const expires = started + options.durationMs;
    const deadline = new AbortController();
    const expired = jobsFailure(
      'login-expired',
      'The manual login window expired.'
    );
    const signal = globalThis.AbortSignal.any([
      workspaceSignal,
      deadline.signal,
    ]);
    this.current = {
      record: {
        id,
        ...options,
        version: 1,
        signature: JSON.stringify(options),
        state: 'opening',
        active: true,
        manual: true,
        authentication: 'unverified',
        startedAt: new Date(started).toISOString(),
        expiresAt: new Date(expires).toISOString(),
        code: null,
      },
    };
    owners.set(this.store, this);
    try {
      this.armDeadline(expires, deadline, expired);
      await this.save({});
      await saveAcknowledgedRecord(this.store, {
        id: loginLatestKey(options.browserSlot),
        requestId: options.requestId,
      });
      signal.throwIfAborted();
      this.current.browser = await this.openSession({
        store: this.store,
        platform: 'hh',
        useCase: 'jobs',
        slot: options.browserSlot,
        headless: false,
        retryableClose: true,
        requireVisible: true,
        ...(options.browserIdleTimeoutMs && {
          persistent: true,
          idleMs: options.browserIdleTimeoutMs,
        }),
        signal,
      });
      signal.throwIfAborted();
      this.watchBrowser();
      this.assertOpening(signal, expires, expired);
      const navigation = await this.current.browser.commander.goto({
        url: 'https://hh.ru/account/login',
        waitUntil: 'domcontentloaded',
        timeout: 30000,
        signal,
      });
      this.assertOpening(signal, expires, expired);
      if (navigation && navigation.status !== 'ready') {
        // The navigation acknowledgement may arrive before the browser event.
        await delay(PAGE_CLOSE_GRACE_MS, undefined, { signal });
        this.assertOpening(signal, expires, expired);
        throw jobsFailure('login-navigation', 'The sign-in page did not load.');
      }
      await this.save({
        state: 'browser-open',
        ...(options.browserIdleTimeoutMs &&
          this.current.browser.persistent &&
          this.current.browser.detach && {
            canRetainBrowser: true,
            browserIdleTimeoutMs:
              this.current.browser.idleMs ?? options.browserIdleTimeoutMs,
          }),
      });
      this.assertOpening(signal, expires, expired);
      const { browserSlot, requestId, startedAt, expiresAt } =
        this.current.record;
      this.current.notice = {
        id: globalThis.crypto.randomUUID(),
        kind: 'hh-manual-login',
        browserSlot,
        requestId,
        startedAt,
        expiresAt,
      };
      return this.status(options);
    } catch (error) {
      if (signal.reason === expired || (!signal.aborted && error === expired)) {
        return this.finishOpeningEvent(options, 'expired');
      }
      if (!signal.aborted && this.current.terminalEvent) {
        return this.finishOpeningEvent(options);
      }
      const state = signal.aborted ? 'cancelled' : 'failed';
      const code =
        error.code === 'jobs-login-retained-headless'
          ? error.code
          : 'jobs-login-open';
      await this.finish(state, code);
      throw error;
    }
  }
  assertOpening(signal, expires, expired) {
    signal.throwIfAborted();
    if (this.current.terminalEvent) {
      throw jobsFailure('login-ended', 'The manual login window ended.');
    }
    if (this.now() >= expires) {
      throw expired;
    }
  }
  async finishOpeningEvent(options, fallback) {
    const current = this.current;
    await current.pageCloseSettled;
    await this.finish(current.terminalEvent ?? fallback);
    return this.status(options);
  }
  armDeadline(expiresAt, deadline, expired) {
    const current = this.current;
    this.timer = this.setTimer(
      () => {
        if (this.current !== current || this.closing || this.finishing) {
          return;
        }
        if (!current.notice) {
          deadline.abort(expired);
        } else if (!current.terminalEvent) {
          current.terminalEvent = 'expired';
          void this.close(loginIdentity(current.record), 'expired').catch(() =>
            this.trace('close-failed')
          );
        }
      },
      Math.max(1, expiresAt - this.now())
    );
    this.timer.unref?.();
  }
  watchBrowser() {
    const current = this.current;
    const { page, context } = current.browser;
    const connection = context?.browser?.() ?? context;
    const identity = loginIdentity(current.record);
    const settle = () => {
      if (!current.notice) {
        return;
      }
      void this.close(identity, current.terminalEvent).catch(() =>
        this.trace('close-failed')
      );
    };
    const close = (state) => {
      if (
        (current.terminalEvent &&
          (current.terminalEvent !== 'closed' || state === 'closed')) ||
        this.closing ||
        this.finishing
      ) {
        return;
      }
      current.terminalEvent = state;
      if (state === 'closed') {
        // Playwright may emit page close before reporting browser disconnection.
        const { promise, resolve } = Promise.withResolvers();
        current.pageCloseSettled = promise;
        current.settlePageClose = resolve;
        current.pageCloseTimer = globalThis.setTimeout(() => {
          resolve();
          settle();
        }, PAGE_CLOSE_GRACE_MS);
        if (current.notice) {
          current.pageCloseTimer.unref?.();
        }
      } else {
        globalThis.clearTimeout(current.pageCloseTimer);
        current.settlePageClose?.();
        settle();
      }
    };
    current.terminalListeners = [
      [page, 'close', () => close('closed')],
      [page, 'crash', () => close('crashed')],
      [connection, 'disconnected', () => close('disconnected')],
    ];
    for (const [source, event, listener] of current.terminalListeners) {
      source?.once?.(event, listener);
    }
    if (connection?.isConnected?.() === false) {
      close('disconnected');
    } else if (page.isClosed?.()) {
      close('closed');
    }
  }
  finish(state, code = null) {
    if (!this.finishing) {
      this.finishing = this.finishCurrent(state, code);
      const clear = () => {
        this.finishing = null;
      };
      this.finishing.then(clear, clear);
    }
    return this.finishing;
  }
  async finishCurrent(state, code) {
    const current = this.current;
    if (!current) {
      return;
    }
    this.clearTimer(this.timer);
    globalThis.clearTimeout(current.pageCloseTimer);
    for (const [source, event, listener] of current.terminalListeners ?? []) {
      source?.off?.(event, listener);
    }
    try {
      if (!current.browserEnded) {
        if (state === 'retained') {
          const browser = current.browser;
          await (browser.handoff ?? browser.detach).call(browser);
        } else {
          await current.browser?.close();
        }
        current.browserEnded = state;
      }
      if (current.browserEnded === 'retained') {
        await this.save({ state: 'retained', code: null, active: false });
      } else {
        await this.save({ state, code, active: false });
      }
    } catch (error) {
      if (!current.browser) {
        this.release();
        throw error;
      }
      // Keep login ownership until browser cleanup and its receipt are acknowledged.
      const handingOff = state === 'retained';
      await this.save({
        state: handingOff ? 'handoff-failed' : 'close-failed',
        code: handingOff ? 'jobs-login-handoff' : 'jobs-login-close',
        active: true,
      });
      if (handingOff) {
        throw jobsFailure(
          'login-handoff',
          'Browser handoff was not confirmed.'
        );
      }
      throw jobsFailure(
        'login-close',
        'The login browser closure was not confirmed.'
      );
    }
    this.release();
  }
  release() {
    this.current = null;
    if (owners.get(this.store) === this) {
      owners.delete(this.store);
    }
  }
  async close(input = {}, state = 'closed') {
    const { login } = await this.status(input);
    if (!login?.active) {
      return { login };
    }
    const identity = loginIdentity(login);
    const owner = owners.get(this.store);
    const current = owner?.current;
    if (current?.record.requestId !== identity.requestId) {
      return this.status(identity);
    }
    return owner.closeCurrent(current, identity, state);
  }
  async handoff(input = {}) {
    const identity = loginIdentity(input);
    if (!identity.requestId) {
      throw jobsFailure('login-input', 'Choose the active login request.');
    }
    const { login } = await this.status(identity);
    if (login?.state === 'retained') {
      return { login };
    }
    const owner = owners.get(this.store);
    const current = owner?.current;
    if (
      !login?.canRetainBrowser ||
      current?.record.requestId !== identity.requestId ||
      !owner.currentNotice()
    ) {
      throw jobsFailure('login-handoff', 'This login cannot be handed off.');
    }
    const allowed = await canReturnToJobRead(current.browser.page);
    if (owner.current !== current || !owner.currentNotice()) {
      return this.status(identity);
    }
    if (!allowed) {
      throw jobsFailure(
        'login-handoff-page',
        'Return to a HeadHunter vacancy, search or résumé list before handing off.'
      );
    }
    return owner.closeCurrent(current, identity, 'retained');
  }
  closeCurrent(current, identity, state) {
    if (!this.closing) {
      this.controller?.abort();
      this.closing = (async () => {
        await this.task?.catch(() => {});
        await this.run(() =>
          this.current === current ? this.finish(state) : undefined
        );
        return this.status(identity);
      })();
      this.closing.then(
        () => {
          this.closing = null;
        },
        () => {
          this.closing = null;
        }
      );
    }
    return this.closing;
  }
  async stop() {
    this.stopped = true;
    await this.cancel();
  }
  async cancel() {
    const owner = owners.get(this.store);
    if (owner && owner !== this) {
      return owner.cancel();
    }
    this.controller?.abort();
    await this.task?.catch(() => {});
    await this.closing?.catch(() => {});
    await this.finish('cancelled');
  }
}

export const createJobLoginService = (options) => {
  const service = new JobLogin(options);
  return {
    stop: () => service.stop(),
    cancel: () => service.cancel(),
    operations: {
      'login-open': (input) => service.start(input),
      'login-status': (input) => service.status(input),
      'login-close': (input) => service.close(input),
      'login-release': (input) => service.handoff(input),
      'login-attention': () => service.attention(),
      'login-attention-focus': (input) => service.focus(input),
    },
  };
};

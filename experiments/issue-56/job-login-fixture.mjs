import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { createVacancyService } from '../../js/src/jobs/service.js';

export const jobLoginInput = (extra = {}) => ({
  browserSlot: 'account-two',
  requestId: 'manual-login',
  ...extra,
});
export const jobLoginFixture = ({
  storeDir = '/synthetic/login-workspace',
} = {}) => {
  const store = createMemoryStore();
  const page = new EventEmitter();
  const context = new EventEmitter();
  const calls = {
    launches: [],
    navigations: [],
    closes: 0,
    detaches: 0,
    focuses: 0,
    traces: [],
  };
  let pageClosed = false;
  let pageUrl = 'about:blank';
  page.isClosed = () => pageClosed;
  page.url = () => pageUrl;
  page.evaluate = async () => false;
  page.bringToFront = async () => {
    calls.focuses++;
  };
  const timers = new Map();
  let time = Date.parse('2026-11-17T17:00:00Z');
  let launch, navigation, closing, detaching;
  const browser = {
    page,
    context,
    commander: {
      goto: async (options) => {
        calls.navigations.push(options);
        pageUrl = options.url;
        return navigation?.(options);
      },
    },
    close: async () => {
      calls.closes++;
      await closing?.();
      pageClosed = true;
    },
  };
  const options = {
    store,
    storeDir,
    availability: async () => ({ available: true }),
    openSession: async (input) => {
      calls.launches.push(input);
      await launch?.(input);
      pageClosed = false;
      pageUrl = 'about:blank';
      return input.persistent
        ? {
            ...browser,
            persistent: { targetId: 'fixture' },
            detach: async () => {
              calls.detaches++;
              await detaching?.();
            },
          }
        : browser;
    },
    login: {
      now: () => time,
      setTimer: (callback, duration) => {
        const timer = { callback, duration };
        timers.set(timer, timer);
        return timer;
      },
      clearTimer: (timer) => timers.delete(timer),
      trace: (state) => calls.traces.push(state),
    },
  };
  const service = createVacancyService(options);
  return {
    store,
    page,
    context,
    options,
    service,
    calls,
    timers,
    beforeLaunch: (value) => {
      launch = value;
    },
    beforeNavigation: (value) => {
      navigation = value;
    },
    beforeClose: (value) => {
      closing = value;
    },
    beforeDetach: (value) => {
      detaching = value;
    },
    returnToVacancies: () => {
      pageUrl = 'https://hh.ru/search/vacancy';
    },
    closeNativePage: () => {
      pageClosed = true;
      page.emit('close');
    },
    advance: (value) => {
      time += value;
    },
    async wait(state, input = jobLoginInput()) {
      for (let i = 0; i < 100; i++) {
        const result = await service['login-status'](input);
        if (result.login?.state === state) {
          return result;
        }
        await delay(2);
      }
      throw new Error(`Manual login never reached ${state}`);
    },
  };
};

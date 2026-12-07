import { makeBrowserCommander } from 'browser-commander';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { startServer } from '../../js/src/server/index.js';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';
import { watchFixturePages } from '../../js/tests/helpers/e2e-page-errors.mjs';
import { gate, vacancySnapshotFixture } from './vacancy-fixture.mjs';
import { createVacancySearchReader } from '../../js/src/jobs/read-search.js';
import { createResumeListReader } from '../../js/src/jobs/read-resumes.js';
import { resumeListHtml } from './resume-list-fixture.mjs';

const traceNavigation = (commander, record, delayMs) => {
  const goto = commander.goto.bind(commander);
  commander.goto = async (input) => {
    record.navigation.push(input.url);
    const began = Date.now();
    try {
      if (delayMs) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      return await goto(input);
    } finally {
      record.navigationMs = Date.now() - began;
    }
  };
};

const fixtureNavigationDelay = () => {
  const delay = Number(process.env.VACANCY_FIXTURE_NAVIGATION_DELAY_MS ?? 0);
  if (!Number.isInteger(delay) || delay < 0 || delay > 3000) {
    throw new Error('Fixture navigation delay must be between 0 and 3000 ms');
  }
  return delay;
};

const traceFocus = (page, record) => {
  record.focuses = 0;
  const bringToFront = page.bringToFront.bind(page);
  page.bringToFront = async () => {
    await bringToFront();
    record.focuses++;
  };
};

const fixturePreferences = ({ key, version }) => {
  globalThis.localStorage.setItem(
    key,
    JSON.stringify({ off: true, v: version })
  );
  if (!globalThis.localStorage.getItem('metaSovereignLocale')) {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
  }
};

const cardHtml = (id) =>
  `<article data-qa="vacancy-serp__vacancy"><a data-qa="serp-item__title" href="https://hh.ru/vacancy/${id}?from=search">Python engineer ${id}</a><span data-qa="vacancy-serp__vacancy-employer">Fixture employer</span><span data-qa="vacancy-serp__vacancy-compensation">от 250 000 ₽</span><span data-qa="vacancy-serp__vacancy-address">Москва</span>${id === '124' ? '<span data-qa="vacancy-serp__vacancy_responded">Already responded</span>' : ''}<button data-qa="vacancy-response-link-top">Apply</button></article>`;
const searchHtml = (url) => {
  const parsed = new URL(url);
  const page = Number(parsed.searchParams.get('page'));
  const next = new URL(url);
  next.searchParams.set('page', String(page + 1));
  return `<h1>Fixture vacancies</h1>${page === 0 ? cardHtml('123') + cardHtml('124') : cardHtml('125')}<a data-qa="serp-item__title" hidden href="https://evil.test/">Hidden template</a><nav data-qa="pager-block"><a data-qa="pager-page" aria-current="page" href="${url.replaceAll('&', '&amp;')}">${page + 1}</a>${page === 0 ? `<a data-qa="pager-page" href="${next.href.replaceAll('&', '&amp;')}">2</a>` : ''}</nav>`;
};
const releaseSearchHydration = (commander, page, record) => {
  const evaluate = commander.evaluate.bind(commander);
  commander.evaluate = async (input) => {
    const result = await evaluate(input);
    if (input.fn.name === 'readVacancySearchDocument') {
      (record.searchReads ??= []).push(result.cards.length);
      if (record.searchReads.length === 1) {
        await page.evaluate(() => {
          const pending = document.querySelector('#pending-search');
          pending.replaceWith(pending.content);
        });
      }
    }
    return result;
  };
};
const traceBlankSearch = (commander) => {
  const evaluate = commander.evaluate.bind(commander);
  commander.evaluate = async (input) => {
    const result = await evaluate(input);
    if (result?.cards?.length) {
      console.log('[blank-search-fixture]', JSON.stringify(result));
    }
    return result;
  };
};
const descriptionHtml = (mode) => {
  const data = vacancySnapshotFixture();
  const selectors = {
    title: 'vacancy-title',
    company: 'vacancy-company-name',
    salary: 'vacancy-salary',
    location: 'vacancy-view-raw-address',
    experience: 'vacancy-experience',
    employment: 'vacancy-view-employment-mode',
    workFormat: 'vacancy-view-work-format',
    published: 'vacancy-view-creation-time',
  };
  return `${
    Object.entries(selectors)
      .map(([key, qa]) => `<p data-qa="${qa}">${data[key]}</p>`)
      .join('') +
    (mode === 'incomplete'
      ? ''
      : `<div data-qa="vacancy-description">${data.description.replaceAll('\n', '<br>')}</div>`)
  }<span data-qa="skills-element">Python</span><span data-qa="skills-element">SQL</span><button data-qa="vacancy-response-link-top">Apply</button>`;
};

const searchFixtureBody = (html, mode, navigationCount) => {
  if (mode === 'hydrating-search') {
    return `<template id="pending-search">${html}</template>`;
  }
  if (mode === 'backoff-search' && navigationCount < 3) {
    return '';
  }
  return mode === 'blank-search' && navigationCount === 1 ? '' : html;
};

const routeVacancyFixture = async (
  route,
  mode,
  exports,
  record,
  searchMode,
  searchTiming
) => {
  const url = new URL(route.request().url());
  const exported = await exports?.route?.(route, mode);
  if (exported) {
    return;
  }
  if (url.origin !== 'https://hh.ru') {
    return route.abort('blockedbyclient');
  }
  const html =
    mode === 'challenge'
      ? '<input name="captcha" aria-label="Challenge">'
      : url.pathname === '/search/vacancy'
        ? searchHtml(url.href)
        : url.pathname === '/applicant/resumes'
          ? resumeListHtml(mode)
          : descriptionHtml(mode);
  const search = url.pathname === '/search/vacancy';
  if (search && route.request().isNavigationRequest()) {
    (record.searchRequests ??= []).push(url.href);
    if (searchTiming) {
      (record.searchAt ??= []).push(searchTiming.now());
    }
  }
  const body = search
    ? searchFixtureBody(html, searchMode, record.searchRequests?.length)
    : html;
  return route.fulfill({
    status: 200,
    contentType: 'text/html; charset=utf-8',
    body: `<!doctype html><html><head><meta charset="utf-8"></head><body>${body}<script>globalThis.fixtureClicks=0;document.addEventListener('click',()=>globalThis.fixtureClicks++);</script></body></html>`,
  });
};

/** Real DOM and commander navigation; provider traffic stays inside owned routes. */
export const vacancyBrowserFixture = async (
  browser,
  {
    exports,
    store = createMemoryStore(),
    cv,
    searchTiming,
    searchReader = createVacancySearchReader,
  } = {}
) => {
  const navigationDelayMs = fixtureNavigationDelay();
  const records = [];
  const errors = [];
  let mode = 'ready';
  let launchGate;
  let app;
  let searchSignal;
  const openSession = async (options) => {
    const record = {
      options,
      navigation: [],
      closed: false,
      clicks: null,
    };
    records.push(record);
    if (launchGate) {
      await launchGate.promise;
    }
    const searchMode = mode;
    const context = await browser.newContext();
    await exports?.prepare?.(context);
    const page = await context.newPage();
    traceFocus(page, record);
    await context.route('**/*', (route) =>
      routeVacancyFixture(
        route,
        mode,
        exports,
        record,
        searchMode,
        searchTiming
      )
    );
    const commander = makeBrowserCommander({
      page,
      enableNetworkTracking: false,
      enableNavigationManager: false,
      enableDialogManager: false,
    });
    traceNavigation(commander, record, navigationDelayMs);
    if (searchMode === 'hydrating-search') {
      releaseSearchHydration(commander, page, record);
    }
    if (
      searchMode === 'blank-search' &&
      process.env.VACANCY_FIXTURE_DEBUG === '1'
    ) {
      traceBlankSearch(commander);
    }
    return {
      page,
      commander,
      // The outer browser is headless in CI. Exercise a requested visible policy explicitly.
      policy: { headless: options.headless ?? true },
      async close() {
        await exports?.beforeClose?.();
        record.clicks = await page
          .evaluate(() => globalThis.fixtureClicks ?? 0)
          .catch(() => 0);
        await commander.destroy();
        await context.close();
        record.closed = true;
      },
    };
  };
  const readSearch = searchReader({ store, openSession, searchTiming });
  const readResumes = createResumeListReader({ store, openSession });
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
    cv,
    vacancies: {
      openSession,
      availability: async () => ({ available: true }),
      readSearch: (url, options) => {
        searchSignal = options.signal;
        return readSearch(url, options);
      },
      readResumes: (options) => {
        searchSignal = options.signal;
        return readResumes(options);
      },
      ...exports?.service({ store, openSession }),
    },
  });
  const base = `http://127.0.0.1:${server.port}`;
  try {
    const context = await browser.newContext({
      viewport: { width: 1180, height: 950 },
    });
    app = await context.newPage();
    watchFixturePages(context, browser, base, errors);
    await app.addInitScript(fixturePreferences, {
      key: TUTORIAL_STORAGE_KEY,
      version: TUTORIAL_VERSION,
    });
    return {
      base,
      page: app,
      records,
      errors,
      store,
      runtimeStore: server.store,
      mode: (value) => {
        mode = value;
      },
      holdLaunch: () => {
        launchGate = gate();
        return () => {
          launchGate.resolve();
          launchGate = null;
        };
      },
      cancellation: () =>
        new Promise((resolve) => {
          if (searchSignal.aborted) {
            resolve();
          } else {
            searchSignal.addEventListener('abort', resolve, { once: true });
          }
        }),
      close: async () => {
        launchGate?.resolve();
        await server.close();
        await context.close();
      },
    };
  } catch (error) {
    await server.close();
    await app?.context().close();
    throw error;
  }
};

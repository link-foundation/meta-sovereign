import { readAssignmentPage } from '../assignments/read-page.js';
import { readHydratedDocument } from '../assignments/vacancy-loading.js';
import { jobsFailure, sameSearch } from './options.js';
import { validateVacancySearch } from './search-result.js';
export { validateVacancySearch } from './search-result.js';

export const readVacancySearchDocument = (reload = null) => {
  const { document, location, performance } = globalThis;
  const visible = (node) => Boolean(node?.getClientRects().length);
  const challenge = [
    ...document.querySelectorAll(
      '[data-qa="captcha"], iframe[src*="captcha"], input[name="captcha"], input[data-qa="account-captcha-input"], input[name="captchaText"], .smart-captcha, .g-recaptcha, .h-captcha'
    ),
  ].some(visible);
  if (challenge) {
    return {
      url: location.href,
      cards: [],
      empty: false,
      challenge: true,
      next: null,
    };
  }
  const text = (root, selector, limit = 1000) => {
    const nodes = [...root.querySelectorAll(selector)].filter(visible);
    if (nodes.length > 1) {
      return null;
    }
    const value = nodes[0]?.innerText.trim() ?? '';
    return value.length <= limit ? value : null;
  };
  const links = [
    ...document.querySelectorAll('a[data-qa="serp-item__title"]'),
  ].filter(visible);
  const cards = links.slice(0, 101).map((link) => {
    const root = link.closest(
      '[data-qa="vacancy-serp__vacancy"], [data-qa="vacancy-serp__vacancy_standard"], [data-qa="vacancy-serp__vacancy_premium"]'
    );
    return {
      url: link.href,
      title: link.innerText.trim(),
      company: root
        ? text(root, '[data-qa="vacancy-serp__vacancy-employer"]')
        : '',
      salary: root
        ? text(root, '[data-qa="vacancy-serp__vacancy-compensation"]')
        : '',
      location: root
        ? text(root, '[data-qa="vacancy-serp__vacancy-address"]')
        : '',
      responded: root
        ? [
            ...root.querySelectorAll(
              '[data-qa="vacancy-serp__vacancy_responded"]'
            ),
          ].some(visible)
        : false,
    };
  });
  const next = [...document.querySelectorAll('a[data-qa="pager-next"]')].filter(
    visible
  );
  const nextNumber =
    Number(new URL(location.href).searchParams.get('page')) + 1;
  const numbered = [
    ...document.querySelectorAll(
      '[data-qa="pager-block"] a[data-qa="pager-page"]'
    ),
  ]
    .filter(visible)
    .filter(
      (link) =>
        Number(new URL(link.href).searchParams.get('page')) === nextNumber
    );
  const destinations = [
    ...new Set([...next, ...numbered].map((link) => link.href)),
  ];
  const result = {
    url: location.href,
    cards,
    empty: [
      ...document.querySelectorAll(
        '[data-qa="vacancy-serp__vacancy-not-found"], [data-qa="vacancy-serp__no-results"]'
      ),
    ].some(visible),
    challenge: false,
    next:
      destinations.length === 0
        ? null
        : destinations.length === 1
          ? destinations[0]
          : false,
  };
  const isBlank = () =>
    cards.length === 0 &&
    result.empty === false &&
    result.next === null &&
    (document.body?.innerText ?? '').trim().length < 50 &&
    ![...document.querySelectorAll('input, textarea, select')].some(visible);
  if (isBlank()) {
    result.blankDocument = performance.timeOrigin;
    if (
      reload?.url === result.url &&
      reload.document === result.blankDocument
    ) {
      location.reload();
      result.reloaded = true;
    }
  }
  return result;
};

const searchLoading = (value, url) =>
  value?.challenge === false &&
  sameSearch(value.url, url) &&
  Array.isArray(value.cards) &&
  value.cards.length === 0 &&
  value.empty === false &&
  value.next === null;

const SEARCH_WAIT_MS = 20_000;
const MAX_BLANK_WAIT_MS = 600_000;

const trace = (value) => {
  if (process.env.MS_JOBS_DISCOVERY_DEBUG === '1') {
    console.error(value);
  }
};

const reloadBlankSearch = async ({ page, commander }, blank, check) => {
  // Arm the main frame before the guarded script issues a same-URL reload.
  const navigation = page
    .waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 10000 })
    .catch(() => null);
  check();
  const result = await commander.evaluate({
    fn: readVacancySearchDocument,
    args: [{ url: blank.url, document: blank.blankDocument }],
  });
  check();
  if (!result?.reloaded) {
    return result;
  }
  trace({ event: 'vacancy-search-blank-reload' });
  const response = await navigation;
  check();
  trace({ event: 'vacancy-search-blank-response', status: response?.status() });
  if (
    !response ||
    response.status() >= 400 ||
    !sameSearch(response.url(), blank.url) ||
    !sameSearch(page.url(), blank.url)
  ) {
    throw jobsFailure(
      'search-unavailable',
      'The vacancy search reload failed.'
    );
  }
  return undefined;
};

const readSearchPhase = async (
  session,
  url,
  { signal, check, timing, delay }
) => {
  let blank;
  const expired = jobsFailure(
    'search-unavailable',
    'The requested vacancy results did not finish loading.'
  );
  try {
    return {
      result: await readHydratedDocument(session, readVacancySearchDocument, {
        ...timing,
        loading: (value) => {
          if (blank === undefined) {
            blank = Number.isFinite(value?.blankDocument) ? value : null;
          }
          if (
            blank &&
            (blank.blankDocument !== value?.blankDocument ||
              blank.url !== value?.url)
          ) {
            blank = null;
          }
          return searchLoading(value, url);
        },
        timeout: () => expired,
        event: 'vacancy-search-wait',
        signal,
        check,
        trace,
        waitBudget: () => (blank ? delay : SEARCH_WAIT_MS),
      }),
    };
  } catch (error) {
    if (
      error !== expired ||
      !blank ||
      !session.page ||
      !sameSearch(blank.url, url)
    ) {
      throw error;
    }
    return { blank, expired };
  }
};

const readLoadedSearch = async (session, url, { adaptive, ...options }) => {
  let delay = SEARCH_WAIT_MS;
  for (let reloads = 0; ; reloads++) {
    const observed = await readSearchPhase(session, url, { ...options, delay });
    if (!observed.blank) {
      return observed.result;
    }
    if (!adaptive && reloads > 0) {
      throw observed.expired;
    }
    const result = await reloadBlankSearch(
      session,
      observed.blank,
      options.check
    );
    if (result !== undefined) {
      return result;
    }
    if (adaptive) {
      delay = Math.min(delay * 2, MAX_BLANK_WAIT_MS);
    }
  }
};

const releaseSearchBrowser = (slot, retention) => async (session) => {
  if (!session.detach || session.page?.isClosed?.()) {
    throw jobsFailure(
      'search-unavailable',
      'The search browser did not stay open.'
    );
  }
  await session.detach();
  return {
    browser: {
      state: 'retained',
      slot,
      idleTimeoutMs: retention.idleMs,
      headless: session.policy?.headless,
    },
  };
};

export const createVacancySearchReader =
  ({ store, openSession, searchTiming }) =>
  (url, { signal, browserSlot, headless, discoveryBudgetMs, retention }) =>
    readAssignmentPage({
      store,
      openSession,
      signal,
      url,
      platform: 'hh',
      slot: browserSlot,
      useCase: 'jobs',
      browserOptions: {
        ...(headless === undefined ? {} : { headless }),
        ...(retention && { retention }),
      },
      kind: 'vacancy-search',
      deadlineMs: discoveryBudgetMs,
      release: retention && releaseSearchBrowser(browserSlot, retention),
      read: readVacancySearchDocument,
      execute: (session, check) =>
        readLoadedSearch(session, url, {
          adaptive: discoveryBudgetMs !== undefined,
          signal,
          check,
          timing: searchTiming,
        }),
      validate: (value) => validateVacancySearch(value, url),
    });

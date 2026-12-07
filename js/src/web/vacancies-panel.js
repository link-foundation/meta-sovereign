import React, { useEffect, useState } from 'react';
import { JobLoginPanel, useJobLogin } from './job-login-panel.js';
import { useDates, useT } from './i18n.js';
import { hhSearchUrl } from '../jobs/options.js';
import {
  foregroundVacancySearchInput,
  vacancyReadRetention,
  vacancySearchInput as searchInput,
  vacancyUrlFilterDisabled,
} from './vacancy-search-input.js';
import { ApplicationPanel } from './application-panel.js';
import { useApplication } from './application-state.js';
import { VacancyResumes } from './vacancy-resumes.js';
import { useResumeExports } from './resume-export-state.js';
import { ResumeExports } from './resume-exports.js';
import { useTechnologyAnalysis } from './technology-state.js';
import { VacancyTechnologies } from './vacancy-technologies.js';
import { useCvTechnologyReview } from './cv-technology-state.js';
import { useCvPreparation } from './cv-prepare-state.js';
import { CvTechnologyReview } from './cv-technology-review.js';
import { useCvSaveWatch } from './cv-watch-state.js';
import { CvSaveWatch } from './cv-watch-panel.js';
import {
  CvTranslationPanel,
  useCvTranslation,
} from './cv-translation-panel.js';
import { useCvWorkplaceReview } from './cv-workplace-state.js';
import { useExperienceWorkplaceReview } from './cv-experience-workplace-state.js';
import { CvWorkplaceReview } from './cv-workplace-panel.js';
import { useVacancyChoices } from './vacancy-choice-state.js';
import { useVacancySkips } from './vacancy-skip-state.js';
import { VacancySkips } from './vacancy-skips.js';
import {
  useDeferredQuestions,
  DeferredQuestions,
} from './deferred-questions.js';
import { VacancyChoices, VacancyChoiceControls } from './vacancy-choices.js';
import { vacancySelectionOptions } from '../jobs/vacancy-selection.js';
import { useVacancyDiscovery } from './discovery-state.js';
import { VacancyDiscoveryView } from './discovery-view.js';
import {
  VacancySelectionSettings,
  VacancySelectionSummary,
  VacancySelectionStatus,
} from './vacancy-selection.js';

const el = React.createElement;
const settingsKey = 'meta-sovereign:vacancy-search';
const retentionDefaults = {
  keepBrowserOpen: false,
  browserIdleTimeout: '30',
  singleTab: true,
};
const defaults = {
  searchUrl: '',
  query: '',
  resume: '',
  area: '',
  salary: '',
  currency: 'RUR',
  order: 'salary_desc',
  remote: false,
  browserSlot: 'jobs',
  mode: 'inherit',
  resumeLanguage: 'ru',
  skipResponded: true,
  excludeText: '',
  ...retentionDefaults,
};
const initialSettings = () => {
  try {
    const raw = globalThis.localStorage?.getItem(settingsKey);
    const saved = raw?.length < 12000 ? JSON.parse(raw) : {};
    return {
      ...defaults,
      ...Object.fromEntries(
        Object.entries(saved).filter(
          ([key, value]) =>
            Object.hasOwn(defaults, key) &&
            typeof value === typeof defaults[key] &&
            (key !== 'resumeLanguage' || ['ru', 'en', 'any'].includes(value))
        )
      ),
    };
  } catch {
    return defaults;
  }
};
const persistSettings = (values) => {
  try {
    globalThis.localStorage?.setItem(settingsKey, JSON.stringify(values));
  } catch {
    /* Reading does not require storage. */
  }
};

const activeVacancyOperation = (busy, resumeExports, cvTranslation) =>
  busy ||
  (resumeExports.job?.state === 'running' ? 'resume-export' : '') ||
  (cvTranslation.comparison?.state === 'running' ? 'cv-translate' : '');
const validSearch = (values) => {
  try {
    hhSearchUrl(searchInput(values, 0));
    vacancySelectionOptions(values);
    return true;
  } catch {
    return false;
  }
};

const validRetention = (values) =>
  !values.keepBrowserOpen ||
  (/^\d{1,4}$/u.test(values.browserIdleTimeout) &&
    Number(values.browserIdleTimeout) >= 1 &&
    Number(values.browserIdleTimeout) <= 1440);

const cancelVacancyOperation = ({ application, api, run }) =>
  application.occupied || application.busy
    ? application.stop()
    : run('cancel', () => api.vacancyCancel());

const useInitialVacancies = (
  api,
  { setCapabilities, setStored, setResumeLists, setLoaded, setError }
) => {
  useEffect(() => {
    let current = true;
    Promise.all([
      api.vacancyCapabilities(),
      api.vacancyStored(),
      api.vacancyResumesStored(),
    ])
      .then(([caps, saved, resumes]) => {
        if (!current) {
          return;
        }
        setCapabilities(caps);
        setStored(saved.entries ?? []);
        setResumeLists(resumes.lists);
        setLoaded(true);
      })
      .catch(() => {
        if (current) {
          setError('server-required');
          setLoaded(true);
        }
      });
    return () => {
      current = false;
    };
  }, [api, setCapabilities, setStored, setResumeLists, setLoaded, setError]);
};

export const useVacancies = (api, workplaceSelection) => {
  const [values, setValues] = useState(initialSettings);
  const [capabilities, setCapabilities] = useState(null);
  const [stored, setStored] = useState([]);
  const [result, setResult] = useState(null);
  const [browserReceipt, setBrowserReceipt] = useState(null);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [resumeLists, setResumeLists] = useState([]);
  useInitialVacancies(api, {
    setCapabilities,
    setStored,
    setResumeLists,
    setLoaded,
    setError,
  });
  const run = async (kind, operation) => {
    setBusy(kind);
    setError('');
    try {
      const answer = await operation();
      if (!answer || answer.ok === false || answer.code) {
        throw new Error(answer?.code ?? 'jobs-unconfirmed');
      }
      return answer;
    } catch (failure) {
      setError(
        `${kind.startsWith('technology-') ? 'jobs-technology:' : kind.startsWith('application-') ? 'jobs-application:' : ''}${failure.code ?? failure.message}`
      );
      return null;
    } finally {
      setBusy('');
    }
  };
  const discovery = useVacancyDiscovery({
    api,
    values,
    retentionSupported: capabilities?.discoveryBrowserRetention === true,
  });
  const application = useApplication({
    api,
    values,
    selected,
    run,
    suggestedSupported: capabilities?.suggestedApplications === true,
    suggestedSettings: discovery.suggested,
  });
  const jobLogin = useJobLogin({
    api,
    values,
    remember: persistSettings,
    retentionSupported: capabilities?.manualLoginRetention === true,
  });
  const discovering = discovery.receipt?.discovery?.phase === 'running';
  application.discovery = discovery;
  application.discoveryRunning = discovering;
  const resumeExports = useResumeExports({ api, values, run });
  const technology = useTechnologyAnalysis({ api, values, run });
  const preparation = useCvPreparation({
    api,
    values,
    run,
    maintenanceSlot: capabilities?.cvPreparationMaintenanceSlot,
  });
  const cvSaveWatch = useCvSaveWatch({ api, values, run });
  const receipt = preparation.preparation;
  const refreshKey = [
    receipt?.providerSaved || receipt?.code === 'jobs-technology-cv-refresh'
      ? receipt.requestId
      : null,
    resumeExports.job?.reviewRefresh?.fingerprint,
  ]
    .filter(Boolean)
    .join(':');
  const cvTechnology = useCvTechnologyReview({
    api,
    values,
    run,
    technology,
    refreshKey,
    lastSavedAt: cvSaveWatch.watch?.lastSavedAt,
  });
  cvTechnology.preparation = preparation;
  const cvWorkplace = useCvWorkplaceReview({
    api,
    values,
    run,
    preparation: cvTechnology.preparation,
  });
  cvWorkplace.experienceReview = useExperienceWorkplaceReview({
    api,
    browserSlot: values.browserSlot,
    run,
    preparation: cvTechnology.preparation,
    selection: workplaceSelection,
  });
  const cvTranslation = useCvTranslation({ api, values, run });
  const choices = useVacancyChoices({ api, values, run });
  const skips = useVacancySkips({ api, values, run });
  const questions = useDeferredQuestions({
    api,
    values,
    run,
    refreshKey: application.receipt?.revision,
  });
  const search = (page = 0) =>
    run('search', async () => {
      const input = foregroundVacancySearchInput(
        values,
        page,
        capabilities?.searchBrowserRetention === true
      );
      hhSearchUrl(input);
      vacancySelectionOptions(input);
      const answer = await api.vacancySearch(input);
      if (Array.isArray(answer?.cards)) {
        setResult({ ...answer, input: { ...values } });
        setBrowserReceipt(answer.browser ?? null);
        persistSettings(values);
      }
      return answer;
    });
  const collect = (url, refresh = false) =>
    run('collect', async () => {
      const options = searchInput(values, 0);
      const answer = await api.vacancyCollect({
        url,
        refresh,
        browserSlot: options.browserSlot,
        headless: options.headless,
        ...vacancyReadRetention(
          values,
          capabilities?.collectionBrowserRetention === true
        ),
      });
      if (answer?.url === url && answer.title && answer.description) {
        const { browser, ...snapshot } = answer;
        setBrowserReceipt(browser ?? null);
        setSelected({
          ...snapshot,
          applicationSearchUrl: result?.url ?? hhSearchUrl(options),
        });
        setStored((rows) =>
          [snapshot, ...rows.filter((row) => row.url !== url)].slice(0, 100)
        );
        persistSettings(values);
      }
      return answer;
    });
  const browserValid = /^[a-z0-9][a-z0-9_-]{0,63}$/u.test(values.browserSlot);
  const operationBusy = workspaceBusy(
    busy,
    resumeExports,
    cvTranslation,
    discovering,
    application
  );
  const suggestions = application.batch.suggestions;
  const loginActive =
    jobLogin.receipt?.login?.active || (jobLogin.busy && !jobLogin.checking);
  const activeOperation = loginActive ? 'manual-login' : operationBusy;
  return {
    values,
    setValues,
    capabilities,
    stored,
    result,
    browserReceipt,
    selected,
    setSelected,
    busy:
      activeOperation ||
      (jobLogin.busy ? 'manual-login' : '') ||
      (suggestions.busy ? 'discovery' : ''),
    // Keep an in-progress edit focused while the workspace reads slot status.
    fieldsLocked: Boolean(activeOperation),
    application,
    jobLogin,
    discovery,
    resumeExports,
    technology,
    cvTechnology,
    cvWorkplace,
    cvSaveWatch,
    cvTranslation,
    choices,
    skips,
    questions,
    error,
    loaded,
    valid:
      browserValid &&
      validSearch(values) &&
      (capabilities?.searchBrowserRetention !== true || validRetention(values)),
    validLatestResumeSearch:
      browserValid &&
      !values.searchUrl &&
      validSearch({ ...values, resume: '' }),
    browserValid,
    collectionValid:
      browserValid &&
      capabilities?.collect === true &&
      (capabilities?.collectionBrowserRetention !== true ||
        validRetention(values)),
    discoveryRetentionValid:
      capabilities?.discoveryBrowserRetention !== true ||
      validRetention(values),
    search,
    collect,
    resumeLists,
    readResumes: () => readSearchResumes({ api, values, run, setResumeLists }),
    selectResume: (hash) => {
      const next = { ...values, resume: hash };
      setValues(next);
      persistSettings(next);
    },
    cancel: () =>
      discovering
        ? discovery.stop()
        : cancelVacancyOperation({ application, api, run }),
  };
};

const Fields = ({ state, t }) => {
  const update = (key, value) =>
    state.setValues({ ...state.values, [key]: value });
  const choices = {
    currency: ['RUR', 'USD', 'EUR'],
    order: ['salary_desc', 'publication_time', 'relevance'],
    mode: ['inherit', 'visible', 'headless'],
    resumeLanguage: ['ru', 'en', 'any'],
  };
  return el(
    'fieldset',
    { className: 'automation-fieldset', disabled: state.fieldsLocked },
    [
      el('legend', { key: 'legend' }, t('vacancy.settings')),
      el(
        'div',
        { key: 'fields', className: 'row' },
        Object.keys(defaults)
          .filter(
            (key) =>
              !Object.hasOwn(retentionDefaults, key) &&
              !['remote', 'skipResponded', 'excludeText'].includes(key)
          )
          .map((key) =>
            el('label', { key, className: 'chat-form-field' }, [
              el(
                'span',
                { key: 'label', className: 'meta' },
                t(`vacancy.${key}`)
              ),
              choices[key]
                ? el(
                    'select',
                    {
                      key: 'input',
                      value: state.values[key],
                      disabled: vacancyUrlFilterDisabled(state.values, key),
                      'data-vacancy-field': key,
                      onChange: (event) => update(key, event.target.value),
                    },
                    choices[key].map((value) =>
                      el(
                        'option',
                        { key: value, value },
                        key === 'currency' ? value : t(`vacancy.${value}`)
                      )
                    )
                  )
                : el('input', {
                    key: 'input',
                    value: state.values[key],
                    type: key === 'salary' ? 'number' : 'text',
                    min: key === 'salary' ? 0 : undefined,
                    maxLength: key === 'searchUrl' ? 6000 : 500,
                    disabled: vacancyUrlFilterDisabled(state.values, key),
                    'data-vacancy-field': key,
                    onChange: (event) => update(key, event.target.value),
                  }),
            ])
          )
      ),
      state.capabilities?.searchBrowserRetention === true
        ? el(SearchBrowserFields, {
            key: 'search-browser',
            values: state.values,
            update,
            t,
            collection: state.capabilities.collectionBrowserRetention === true,
          })
        : null,
      state.values.searchUrl
        ? el(
            'p',
            { key: 'url-hint', className: 'meta' },
            t('vacancy.searchUrlHint')
          )
        : null,
      el('label', { key: 'remote', className: 'check' }, [
        el('input', {
          key: 'input',
          type: 'checkbox',
          checked: state.values.remote,
          disabled: vacancyUrlFilterDisabled(state.values, 'remote'),
          'data-vacancy-field': 'remote',
          onChange: (event) => update('remote', event.target.checked),
        }),
        t('vacancy.remote'),
      ]),
      el(VacancySelectionSettings, { key: 'selection', state, t, update }),
    ]
  );
};

const SearchBrowserFields = ({ values, update, t, collection }) => {
  const check = (key, label = key) =>
    el('label', { key, className: 'check' }, [
      el('input', {
        key: 'input',
        type: 'checkbox',
        checked: values[key],
        'data-vacancy-field': key,
        onChange: (event) => update(key, event.target.checked),
      }),
      el('span', { key: 'label' }, t(`vacancy.${label}`)),
    ]);
  return el(
    'div',
    { className: 'row', 'data-vacancy-browser-retention': true },
    [
      check(
        'keepBrowserOpen',
        collection ? 'keepVacancyBrowserOpen' : undefined
      ),
      values.keepBrowserOpen
        ? el('label', { key: 'idle', className: 'chat-form-field' }, [
            el(
              'span',
              { key: 'label', className: 'meta' },
              t('vacancy.browserIdleTimeout')
            ),
            el('input', {
              key: 'input',
              type: 'number',
              min: 1,
              max: 1440,
              step: 1,
              value: values.browserIdleTimeout,
              'aria-invalid': !validRetention(values),
              'data-vacancy-field': 'browserIdleTimeout',
              onChange: (event) =>
                update('browserIdleTimeout', event.target.value),
            }),
          ])
        : null,
      values.keepBrowserOpen
        ? check('singleTab', collection ? 'singleVacancyTab' : undefined)
        : null,
    ]
  );
};
const action = (id, label, onClick, disabled) =>
  el(
    'button',
    { key: id, type: 'button', 'data-vacancy-action': id, onClick, disabled },
    label
  );

const Results = ({ state, t, idle, live }) => {
  const unchanged =
    state.result &&
    JSON.stringify(state.values) === JSON.stringify(state.result.input);
  return state.result
    ? el(
        'div',
        { key: 'results', className: 'col', 'data-vacancy-results': true },
        [
          el(VacancySelectionSummary, { key: 'selection', state, t }),
          el(
            'p',
            { key: 'page', className: 'meta' },
            t('vacancy.page', {
              page: state.result.page + 1,
              count: state.result.cards.length,
            })
          ),
          ...state.result.cards.map((card) =>
            el(
              'article',
              {
                key: card.url,
                className: 'col',
                'data-vacancy-card': card.url,
              },
              [
                el(
                  'a',
                  {
                    key: 'title',
                    href: card.url,
                    target: '_blank',
                    rel: 'noreferrer',
                  },
                  card.title
                ),
                el(
                  'span',
                  { key: 'meta', className: 'meta' },
                  [
                    card.company,
                    card.salary,
                    card.location,
                    card.responded ? t('vacancy.responded') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')
                ),
                action(
                  'collect',
                  t('vacancy.collect'),
                  () => state.collect(card.url),
                  !idle || !state.collectionValid
                ),
                el(VacancyChoiceControls, {
                  key: `choice:${state.values.browserSlot}`,
                  state,
                  card,
                  t,
                }),
                el(VacancySelectionStatus, {
                  key: 'selection',
                  state,
                  card,
                  t,
                }),
              ]
            )
          ),
          el('div', { key: 'pages', className: 'row' }, [
            action(
              'previous',
              t('vacancy.previous'),
              () => state.search(state.result.page - 1),
              !idle || !live || !unchanged || state.result.page === 0
            ),
            action(
              'next',
              t('vacancy.next'),
              () => state.search(state.result.nextPage),
              !idle || !live || !unchanged || state.result.nextPage === null
            ),
          ]),
        ]
      )
    : null;
};
const Snapshot = ({ state, t, idle }) => {
  const { dateTime } = useDates();
  return state.selected
    ? el(
        'article',
        {
          key: 'selected',
          className: 'col',
          'data-vacancy-snapshot': state.selected.url,
        },
        [
          el('h3', { key: 'title' }, state.selected.title),
          el(
            'p',
            { key: 'date', className: 'meta' },
            `${state.selected.company} · ${dateTime(state.selected.capturedAt)}`
          ),
          ...['firstSeenAt', 'lastSeenAt']
            .filter((key) => state.selected[key])
            .map((key) =>
              el(
                'p',
                { key, className: 'meta', 'data-vacancy-observed': key },
                `${t(`vacancy.${key}`)}: ${dateTime(state.selected[key])}`
              )
            ),
          state.selected.status === 'applied'
            ? el(
                'p',
                {
                  key: 'applied',
                  className: 'meta',
                  'data-vacancy-applied': true,
                },
                t('vacancy.appliedAt', {
                  date: dateTime(state.selected.appliedAt),
                })
              )
            : null,
          el(
            'a',
            {
              key: 'url',
              href: state.selected.url,
              target: '_blank',
              rel: 'noreferrer',
            },
            state.selected.url
          ),
          ...[
            'salary',
            'location',
            'experience',
            'employment',
            'workFormat',
            'published',
          ]
            .filter((key) => state.selected[key])
            .map((key) =>
              el(
                'p',
                { key, className: 'meta' },
                `${t(`vacancy.${key === 'salary' ? 'salaryValue' : key}`)}: ${state.selected[key]}`
              )
            ),
          el(
            'p',
            { key: 'skills', className: 'meta' },
            state.selected.skills.join(' · ')
          ),
          el(
            'pre',
            {
              key: 'description',
              style: {
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                fontFamily: 'inherit',
              },
            },
            state.selected.description
          ),
          action(
            'refresh',
            t('vacancy.refresh'),
            () => state.collect(state.selected.url, true),
            !idle || !state.collectionValid
          ),
        ]
      )
    : null;
};

const CvEvidencePanels = ({ state, t }) =>
  el(React.Fragment, null, [
    state.cvTranslation
      ? el(CvTranslationPanel, {
          key: `translation:${state.values.browserSlot}`,
          state,
          t,
        })
      : null,
    state.cvSaveWatch
      ? el(CvSaveWatch, { key: state.values.browserSlot, state, t })
      : null,
    state.resumeExports
      ? el(ResumeExports, { key: 'exports', state, t })
      : null,
    state.technology
      ? el(VacancyTechnologies, { key: 'technology', state, t })
      : null,
    state.cvTechnology
      ? el(CvTechnologyReview, { key: 'cv-technology', state, t })
      : null,
    state.cvWorkplace
      ? el(CvWorkplaceReview, { key: 'cv-workplace', state, t })
      : null,
  ]);

export const VacanciesScreen = ({ state }) => {
  const t = useT();
  const idle = !state.busy;
  const live = state.capabilities?.search === true;
  return el(
    'section',
    {
      className: 'col',
      'data-vacancies': true,
      'aria-label': t('vacancy.title'),
    },
    [
      el('h2', { key: 'title' }, t('vacancy.title')),
      el('p', { key: 'hint', className: 'meta' }, t('vacancy.hint')),
      el(Fields, { key: 'settings', state, t }),
      el(JobLoginPanel, { key: 'login', state, t }),
      el(VacancyResumes, { key: 'resumes', state, t }),
      el(VacancyDiscoveryView, {
        key: `discovery:${state.values.browserSlot}`,
        state,
        t,
      }),
      el(CvEvidencePanels, { key: 'evidence', state, t }),
      el('div', { key: 'actions', className: 'row' }, [
        action(
          'search',
          t('vacancy.search'),
          () => state.search(),
          !idle || !live || !state.valid
        ),
        action(
          'stop',
          t('vacancy.stop'),
          state.cancel,
          idle || state.busy === 'cancel'
        ),
      ]),
      !state.loaded
        ? el('p', { key: 'loading', role: 'status' }, t('vacancy.loading'))
        : !live
          ? el(
              'p',
              { key: 'offline', role: 'status' },
              t('vacancy.unavailable')
            )
          : null,
      state.busy
        ? el(
            'p',
            { key: 'busy', role: 'status' },
            t(
              state.busy.startsWith('technology-')
                ? 'technology.working'
                : state.busy.startsWith('application-')
                  ? 'application.working'
                  : 'vacancy.working'
            )
          )
        : null,
      state.error
        ? el(
            'p',
            { key: 'error', role: 'alert', 'data-vacancy-error': true },
            state.error === 'jobs-browser-in-use'
              ? t('vacancy.browserInUse')
              : `${t(state.error.startsWith('jobs-technology') ? 'technology.failed' : state.error.startsWith('jobs-application') ? 'application.failed' : 'vacancy.failed')} (${state.error})`
          )
        : null,
      state.browserReceipt && idle
        ? el(
            'p',
            {
              key: 'retained',
              className: 'meta',
              role: 'status',
              'data-vacancy-retained':
                state.browserReceipt.state === 'retained' || undefined,
              'data-vacancy-browser-state': state.browserReceipt.state,
            },
            state.browserReceipt.state === 'retained'
              ? t('vacancy.browserRetained', {
                  slot: state.browserReceipt.slot,
                  minutes: state.browserReceipt.idleTimeoutMs / 60000,
                })
              : t('vacancy.browserCacheOnly')
          )
        : null,
      el(Results, { key: 'results', state, t, idle, live }),
      el(VacancyChoices, {
        key: `choices:${state.values.browserSlot}`,
        state,
        t,
      }),
      el(VacancySkips, { key: `skips:${state.values.browserSlot}`, state, t }),
      el(DeferredQuestions, {
        key: `questions:${state.values.browserSlot}`,
        state,
        t,
      }),
      el('h3', { key: 'stored-title' }, t('vacancy.cached')),
      ...state.stored.map((row) =>
        action(row.id, row.title, () => state.setSelected(row), !idle)
      ),
      state.loaded && !state.stored.length
        ? el('p', { key: 'empty', className: 'meta' }, t('vacancy.empty'))
        : null,
      el(Snapshot, { key: 'selected', state, t, idle }),
      el(ApplicationPanel, { key: 'application', state, t }),
    ]
  );
};
export const VacanciesPanel = ({ api, workplaceSelection }) =>
  el(VacanciesScreen, { state: useVacancies(api, workplaceSelection) });

const workspaceBusy = (
  busy,
  resumeExports,
  cvTranslation,
  discovering,
  application
) =>
  activeVacancyOperation(busy, resumeExports, cvTranslation) ||
  (discovering ? 'discovery' : '') ||
  (application.batch.receipt?.batch?.active ? 'application-batch' : '') ||
  ((application.batch.suggestions.busy &&
    !application.batch.suggestions.checking) ||
  application.batch.suggestions.receipt?.suggested?.active
    ? 'discovery'
    : '') ||
  (application.occupied ? 'application-owned' : '');

const readSearchResumes = ({ api, values, run, setResumeLists }) =>
  run('resumes', async () => {
    const options = searchInput(values, 0);
    const answer = await api.vacancyResumes({
      browserSlot: options.browserSlot,
      headless: options.headless,
      resumeLanguage: options.resumeLanguage,
    });
    if (Array.isArray(answer?.entries)) {
      setResumeLists((lists) => [
        answer,
        ...lists.filter((list) => list.browserSlot !== answer.browserSlot),
      ]);
    }
    return answer;
  });

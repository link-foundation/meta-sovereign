import { browserAvailability } from '../cv/browser.js';
import { jobBrowserDependencies } from './browser-dependencies.js';
import { retainJobReadBrowser } from './browser-slot-owner.js';
import { createJobLoginService, jobLoginOwned } from './login-service.js';
import { createAssignmentVacancyReader } from '../assignments/vacancy-reader.js';
import { configureVacancyArchive } from '../assignments/vacancy-archive.js';
import { vacancySnapshot } from '../assignments/vacancy.js';
import { configureLegacyVacancies } from '../assignments/vacancy-legacy-cache.js';
import {
  collectionOptions,
  hhSearchUrl,
  jobsBrowserOptions,
  jobsFailure,
  jobsSearchBrowserOptions,
} from './options.js';
import { createVacancySearchReader } from './read-search.js';
import { createResumeListReader } from './read-resumes.js';
import { createResumeListControl } from './resume-list-service.js';
import path from 'node:path';
import { defaultStoreDir } from '../storage/app-directory.js';
import { createResumeExportReader } from './read-resume-exports.js';
import { createResumeExportControl } from './resume-export-control.js';
import {
  storedResumeExports,
  readResumeExportFile,
} from './resume-export-files.js';
import {
  createTechnologyService,
  storedVacancies,
} from './technology-service.js';
import {
  prepareBilingualReviewRefresh,
  storedBilingualCvReview,
} from './cv-technology-service.js';
import { createCvWatchService } from './cv-watch-service.js';
import { createCvPublicationService } from './cv-publication-service.js';
import { createCvPrepareService } from './cv-prepare-service.js';
import { createCvWorkplaceQueue } from './cv-workplace-queue.js';
import { createCvTranslationService } from './cv-translation-service.js';
import { createVacancyChoiceService } from './vacancy-choice-service.js';
import { createVacancySkipService } from './vacancy-skip-service.js';
import { vacancySelectionOptions } from './vacancy-selection.js';
import { reviewVacancySearch } from './vacancy-selection-service.js';
import { acknowledgedRead, acknowledgedWrite } from './acknowledged-store.js';
import { createVacancyDiscovery } from './discovery.js';
import { SuggestedApplicationService } from './suggested-application-service.js';
import {
  applicationAliasEvidence,
  applicationAliasReview,
} from './application-alias-review.js';
import { cvReviewApplication } from './cv-technology-result.js';
import {
  createApplicationService,
  applicationOwned,
  applicationOwnsReview,
} from './application-service.js';

const owners = new WeakMap();
const editors = new WeakMap();
const usesStandaloneEditor = (options) =>
  options?.openEditor === true &&
  (options.reviewKind === undefined || options.reviewKind === 'workplace');
const canShareWithStandaloneEditor = (owner) =>
  owner === 'application' || owner === 'browse';
const workspaceOwned = (store, owner, ownsEditorSource) => {
  const editor = editors.get(store);
  return (
    owners.has(store) ||
    (editor &&
      (usesStandaloneEditor(editor)
        ? !canShareWithStandaloneEditor(owner)
        : editor.localReview || !ownsEditorSource?.(editor))) ||
    (owner !== 'application' && applicationOwned(store)) ||
    (owner !== 'login' && jobLoginOwned(store))
  );
};
const loginControl = ({ store, openSession, login }, run) =>
  createJobLoginService({
    store,
    openSession,
    run: (operation) => run(operation, 'login'),
    ...login,
  });

/** Finite owned work. Stop drains the issued browser before releasing ownership. */
export const createVacancyService = (options) => {
  configureVacancyArchive(options.store, options.vacancyCacheDir);
  configureLegacyVacancies(options.store, options.legacyVacancyDirectories);
  return createWorkspaceVacancyService(jobBrowserDependencies(options));
};

const createWorkspaceVacancyService = ({
  store,
  openSession,
  availability = browserAvailability,
  readSearch = createVacancySearchReader({ store, openSession }),
  readVacancy = createAssignmentVacancyReader({ store, openSession }),
  readResumes = createResumeListReader({ store, openSession }),
  storeDir = defaultStoreDir(),
  artifactRoot = path.join(storeDir, 'resume-exports'),
  readResumeExports = createResumeExportReader({
    store,
    openSession,
    artifactRoot,
    storeDir,
  }),
  cvWatch = {},
  cvPublication = {},
  cvPrepare = {},
  cvTranslation = {},
  cvAliasAudit,
  application = {},
  discovery = {},
  login = {},
}) => {
  let active;
  let editor;
  let stopping;
  const run = (operation, owner = null, editorOptions, ownsEditorSource) => {
    if (stopping) {
      return Promise.reject(
        jobsFailure('stopped', 'Vacancy reading has stopped.')
      );
    }
    const standaloneEditor = usesStandaloneEditor(editorOptions);
    const busy = standaloneEditor
      ? jobLoginOwned(store) ||
        (owners.has(store) && !canShareWithStandaloneEditor(owners.get(store)))
      : workspaceOwned(store, owner, ownsEditorSource) ||
        (editorOptions &&
          (applicationOwned(store) ||
            editorOptions.reviewKind === 'application-bilingual') &&
          !applicationOwnsReview(store, editorOptions));
    if (busy || (editorOptions && editors.has(store))) {
      return Promise.reject(
        jobsFailure('busy', 'Another vacancy read owns this workspace.')
      );
    }
    if (editorOptions) {
      editors.set(store, editorOptions);
    } else {
      owners.set(store, owner);
    }
    const controller = new AbortController();
    const task = Promise.resolve()
      .then(() => {
        controller.signal.throwIfAborted();
        return operation(controller.signal);
      })
      .finally(() => {
        if (editorOptions) {
          editor = null;
          editors.delete(store);
        } else {
          active = null;
          owners.delete(store);
        }
      });
    if (editorOptions) {
      editor = { controller, task };
    } else {
      active = { controller, task };
    }
    return task;
  };
  const cancel = async () => {
    try {
      await Promise.all([suggested.cancel(), drain()]);
    } finally {
      await applications.cancel();
      await manualLogin.cancel();
    }
    return { stopped: true };
  };
  const drain = async () => {
    const jobs = [active, editor].filter(Boolean);
    for (const job of jobs) {
      job.controller.abort();
    }
    await Promise.allSettled(jobs.map((job) => job.task));
  };
  const applicationArtifactRoot = application.artifactRoot ?? artifactRoot;
  const preparation = createCvPrepareService({
    store,
    artifactRoot,
    applicationArtifactRoot,
    readVacancies: async () => (await storedVacancies(store)).entries,
    run,
    runWithEditor: (operation, options) =>
      run(operation, 'application', options),
    refreshPair: async (record, signal) => {
      const { review } = await storedBilingualCvReview(store, record);
      if (review?.fingerprint !== record.fingerprint) {
        throw jobsFailure('export-conflict', 'Use the exact bilingual review.');
      }
      const input = {
        requestId: record.refreshExportId,
        browserSlot: record.browserSlot,
        ...(record.reviewKind === 'application-bilingual' && {
          applicationPreparation: record.requestId,
        }),
        refreshReview: record.fingerprint,
        resumes: review.sources.map(({ identity }) => identity.hash),
        formats: ['html'],
      };
      return usesStandaloneEditor(record)
        ? exports.startInStandaloneEditor(input, signal, record)
        : exports.start(input, signal);
    },
    ...cvPrepare,
  });
  const exports = createResumeExportControl({
    store,
    run,
    read: readResumeExports,
    runInStandaloneEditor: (operation, options) =>
      run(operation, null, options),
    occupied: () => owners.has(store) || editors.has(store),
    openApplicationEditor: {
      scope: async (options) => {
        const { preparation: saved } = await preparation.operations[
          'cv-prepare-status'
        ]({
          requestId: options.applicationPreparation,
          browserSlot: options.browserSlot,
        });
        if (
          saved?.reviewKind !== 'application-bilingual' ||
          !saved.providerSaved ||
          saved.fingerprint !== options.refreshReview ||
          !options.resumes.includes(saved.hash)
        ) {
          throw jobsFailure(
            'export-conflict',
            'Use the confirmed Save for this bilingual review.'
          );
        }
        return saved;
      },
      run: (operation, options) => run(operation, 'application', options),
    },
    prepareReviewRefresh: (options, signal) =>
      prepareBilingualReviewRefresh(
        {
          store,
          artifactRoot,
          readVacancies: async () => (await storedVacancies(store)).entries,
        },
        options,
        signal
      ),
  });
  const applications = createApplicationService({
    store,
    storeDir,
    artifactRoot,
    openSession,
    run: (operation) =>
      run(operation, 'application', undefined, applications.ownsReview),
    ...application,
  });
  const manualLogin = loginControl({ store, openSession, login }, run);
  const discoveries = createVacancyDiscovery({
    store,
    artifactRoot,
    run: discoveryRun(run, applications),
    readSearch,
    readVacancy,
    readResumes,
    retryWaiting: applications.retryWaiting,
    skipContext: applications.skipContext,
    ...discovery,
  });
  const suggested = new SuggestedApplicationService({
    store,
    run: (operation) => run(operation, 'browse'),
    discoveries: discoveries.operations,
    applications: applications.operations,
    startBatch: applications.startBatch,
  });
  return {
    ...manualLogin.operations,
    ...discoveries.operations,
    ...createResumeListControl({ store, read: readResumes, artifactRoot, run }),
    ...applications.operations,
    'application-suggested-start': (input) => suggested.start(input),
    'application-suggested-status': (input) => suggested.status(input),
    'application-suggested-stop': (input) => suggested.stop(input),
    'application-alias-review': (input) =>
      acknowledgedRead(store, () =>
        applicationAliasReview(
          { store, artifactRoot: applicationArtifactRoot },
          input
        )
      ),
    ...createVacancyChoiceService({ store, run }),
    ...createVacancySkipService({ store, run }),
    ...createTechnologyService({
      store,
      artifactRoot,
      run,
      cvPrepare,
      runInitialApplicationReview: (operation, input) => {
        if (input.applicationExport !== undefined) {
          throw jobsFailure(
            'technology-conflict',
            'Use one application review scope.'
          );
        }
        const application = cvReviewApplication(input.application);
        const { browserSlot } = jobsBrowserOptions(input);
        const scope = {
          applicationUrl: application.url,
          applicationRequestId: application.requestId,
          browserSlot,
          reviewKind: 'application-bilingual',
          localReview: true,
        };
        return acknowledgedWrite(
          store,
          (task) => run(task, 'application', scope),
          async (signal) => {
            const evidence = await applicationAliasEvidence(
              { store, artifactRoot: applicationArtifactRoot },
              { ...application, browserSlot }
            );
            return operation(signal, evidence);
          }
        );
      },
      runApplicationReview: async (operation, input) => {
        const paired = await exports.reviewScope(input);
        return acknowledgedWrite(
          store,
          (task) => run(task, 'application', paired.scope),
          (signal) => operation(signal, undefined, paired)
        );
      },
    }),
    ...createCvWatchService({ store, run, ...cvWatch }),
    ...createCvPublicationService({
      store,
      artifactRoot,
      run,
      ...cvPublication,
    }),
    ...preparation.operations,
    ...createCvWorkplaceQueue({
      store,
      artifactRoot,
      preparation: preparation.operations,
    }),
    resumeCvAliasRefresh: preparation.resumeCvAliasRefresh,
    ...createCvTranslationService({ store, run, ...cvTranslation }),
    async capabilities() {
      return {
        ...vacancyCapabilities(await availability()),
        ...((cvAliasAudit?.prepareWorkplaces ||
          cvAliasAudit?.prepareAliases) && {
          cvPreparationMaintenanceSlot: cvAliasAudit.browserSlot,
        }),
      };
    },
    'resume-export': exports.start,
    'resume-export-status': exports.status,
    'resume-export-drain': exports.drain,
    'resume-export-cancel': exports.cancel,
    'resume-exports-stored': () => storedResumeExports(store),
    'resume-export-file': (input) =>
      readResumeExportFile({ store, artifactRoot }, input),
    search: createVacancySearch({ store, run, readSearch, applications }),
    collect(input) {
      const { url, refresh, ...options } = collectionOptions(input);
      return acknowledgedWrite(
        store,
        (operation) => run(operation, 'browse'),
        (signal) =>
          collectVacancy({ store, readVacancy, url, refresh, signal, options })
      );
    },
    stored: () => acknowledgedRead(store, () => storedVacancies(store)),
    cancel,
    stop() {
      return (stopping ??= Promise.resolve().then(async () => {
        const drained = preparation.stop();
        try {
          await Promise.all([suggested.cancel(), drain()]);
        } finally {
          await manualLogin.stop();
          await applications.stop();
          await discoveries.stop();
          await drained;
        }
      }));
    },
  };
};

const collectVacancy = async ({
  store,
  readVacancy,
  url,
  refresh,
  signal,
  options,
}) => {
  if (!options.retention) {
    return vacancySnapshot(store, readVacancy, url, refresh, signal, options);
  }
  let browser = { state: 'cache-only', slot: options.browserSlot };
  const release = retainJobReadBrowser(options.browserSlot, options.retention);
  const capture = async (target, browserOptions) => {
    const snapshot = await readVacancy(target, { ...browserOptions, release });
    const receipt = snapshot.browser;
    if (
      receipt?.state !== 'retained' ||
      receipt.slot !== options.browserSlot ||
      receipt.idleTimeoutMs !== options.retention.idleMs ||
      typeof receipt.headless !== 'boolean'
    ) {
      throw jobsFailure(
        'browser-retention',
        'The retained vacancy browser was not confirmed.'
      );
    }
    browser = receipt;
    return snapshot;
  };
  const saved = await vacancySnapshot(
    store,
    capture,
    url,
    refresh,
    signal,
    options
  );
  return { ...saved, browser };
};

const createVacancySearch =
  ({ store, run, readSearch, applications }) =>
  (input) => {
    const url = hhSearchUrl(input);
    const options = jobsSearchBrowserOptions(input);
    vacancySelectionOptions(input);
    return run(async (signal) => {
      const result = await readSearch(url, { ...options, signal });
      signal.throwIfAborted();
      return reviewVacancySearch(
        store,
        result,
        input,
        applications.retryWaiting,
        applications.skipContext
      );
    }, 'browse');
  };

const discoveryRun = (run, applications) => (work) =>
  applications.batchOwned()
    ? Promise.reject(
        jobsFailure('busy', 'An application batch owns this workspace.')
      )
    : run(work, 'browse');

const vacancyCapabilities = (browser) => ({
  ...browser,
  search: browser.available === true,
  searchBrowserRetention: browser.available === true,
  collectionBrowserRetention: browser.available === true,
  discoveryBrowserRetention: browser.available === true,
  manualLogin: browser.available === true,
  manualLoginRetention: browser.available === true,
  manualLoginAttention: true,
  discovery: browser.available === true,
  collect: browser.available === true,
  resumes: browser.available === true,
  resumeExport: browser.available === true,
  cached: true,
  localChoices: true,
  selectionReview: browser.available === true,
  technologyAnalysis: true,
  technologyReview: true,
  technologyProviderSave: false,
  cvTranslation: true,
  cvSaveWatch: browser.available === true,
  cvSnapshotPublication: true,
  applicationReview: browser.available === true,
  suggestedApplications: browser.available === true,
  applicationAttention: true,
  apply: false,
});

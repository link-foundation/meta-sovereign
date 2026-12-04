/** Owned server browser operations and separately validated offline snapshots. */
import { vacancyContent } from '../assignments/vacancy-content.js';
import { assignmentVacancyUrl } from '../assignments/validation.js';
import { jobsFailure } from '../jobs/options.js';
import { confirmedVacancySearch } from '../jobs/search-result.js';
import {
  resumeList,
  chooseSearchResume,
  resumeHash,
} from '../jobs/resume-list.js';
import { storedResumeLists } from '../jobs/resume-cache.js';
import { resumeExportJob } from '../jobs/resume-export-control.js';
import {
  resumeExportResult,
  resumeExportId,
  invalidResumeExport,
} from '../jobs/resume-export-result.js';
import {
  resumeExportOptions,
  resumeExportRequestId,
} from '../jobs/resume-export-options.js';
import { createTechnologyApi } from './technology-api.js';
import { createCvTechnologyApi } from './cv-technology-api.js';
import { createCvWatchApi } from './cv-watch-api.js';
import { createCvPublicationApi } from './cv-publication-api.js';
import { createCvPrepareApi } from './cv-prepare-api.js';
import { createCvTranslationApi } from './cv-translation-api.js';
import { createCvWorkplaceApi } from './cv-workplace-api.js';
import { createVacancyChoiceApi } from './vacancy-choice-api.js';
import { createVacancySkipApi } from './vacancy-skip-api.js';
import { createVacancyQuestionApi } from './vacancy-question-api.js';
import { createApplicationApi } from './application-api.js';
import { vacancySelectionResult } from '../jobs/vacancy-selection.js';
import { createDiscoveryApi } from './discovery-api.js';
import { createJobLoginApi } from './job-login-api.js';

const confirmedResumes = (answer, input) => {
  const list = resumeList(answer, input.browserSlot ?? 'jobs', true);
  const choice = chooseSearchResume(list, input);
  if (
    !Object.entries(choice).every(
      ([key, value]) => answer.selection?.[key] === value
    )
  ) {
    throw jobsFailure(
      'unconfirmed',
      'The requested resume selection was not confirmed.'
    );
  }
  return { ...list, selection: choice };
};
const confirmedReadBrowser = (browser, input, collection = false) => {
  const slot = input.browserSlot ?? 'jobs';
  if (
    collection &&
    input.refresh !== true &&
    browser?.state === 'cache-only' &&
    browser.slot === slot
  ) {
    return { state: 'cache-only', slot };
  }
  if (
    browser?.state !== 'retained' ||
    browser.slot !== slot ||
    browser.idleTimeoutMs !== (input.browserIdleTimeout ?? 30) * 60000 ||
    typeof browser.headless !== 'boolean'
  ) {
    throw jobsFailure(
      'unconfirmed',
      'The vacancy browser receipt was not confirmed.'
    );
  }
  return {
    state: 'retained',
    slot: browser.slot,
    idleTimeoutMs: browser.idleTimeoutMs,
    headless: browser.headless,
  };
};
const confirmed = (operation, answer, input) => {
  if (answer.ok === false) {
    return answer;
  }
  if (operation === 'resumes') {
    return confirmedResumes(answer, input);
  }
  if (operation === 'cancel') {
    if (answer.stopped !== true) {
      throw jobsFailure(
        'unconfirmed',
        'Stopping the vacancy read was not confirmed.'
      );
    }
    return { stopped: true };
  }
  if (operation === 'collect') {
    return {
      id: answer.id,
      ...vacancyContent(answer, assignmentVacancyUrl(input.url)),
      ...(input.keepBrowserOpen === true && {
        browser: confirmedReadBrowser(answer.browser, input, true),
      }),
    };
  }
  const result = confirmedVacancySearch(answer, input);
  return {
    ...result,
    capturedAt: answer.capturedAt,
    ...(input.keepBrowserOpen === true && {
      browser: confirmedReadBrowser(answer.browser, input),
    }),
    ...(answer.selection === undefined
      ? {}
      : {
          selection: vacancySelectionResult(answer.selection, result, input),
        }),
  };
};
const savedResumes = (answer) => {
  if (!Array.isArray(answer?.lists) || answer.lists.length > 100) {
    throw jobsFailure(
      'unconfirmed',
      'The saved resume lists were not confirmed.'
    );
  }
  return { lists: answer.lists.map((row) => resumeList(row, undefined, true)) };
};
const confirmedExport = (result, requestId) => {
  if (!result?.state && (result?.code || result?.ok === false)) {
    throw jobsFailure('export-unconfirmed', result.code ?? 'server-required');
  }
  const job = resumeExportJob(result);
  if (job.requestId !== requestId) {
    invalidResumeExport();
  }
  return job;
};
export const createVacancyApi = ({ get, report, local, fileUrl }) => ({
  ...createDiscoveryApi({ get, report }),
  ...createJobLoginApi({ get, report }),
  ...createApplicationApi({ get, report }),
  ...createVacancyChoiceApi({ get, report, local }),
  ...createVacancySkipApi({ get, report, local }),
  ...createVacancyQuestionApi({ get, report, local }),
  ...createTechnologyApi({ get, report, local }),
  ...createCvTechnologyApi({ get, report, local }),
  ...createCvWatchApi({ get, report, local }),
  ...createCvPublicationApi({ get, report, local }),
  ...createCvPrepareApi({ get, report, local }),
  ...createCvTranslationApi({ get, report, local }),
  ...createCvWorkplaceApi({ get, report, local }),
  vacancyCapabilities: async () =>
    (await get('/api/vacancies/capabilities')) ?? {
      available: false,
      manualLogin: false,
      manualLoginRetention: false,
      search: false,
      discovery: false,
      collect: false,
      resumes: false,
      resumeExport: false,
      applicationReview: false,
      apply: false,
      cached: true,
      localChoices: false,
      selectionReview: false,
      reason: 'server-required',
    },
  vacancyResumesStored: async () =>
    savedResumes(
      (await get('/api/vacancies/resumes-stored')) ??
        (await storedResumeLists(async (predicate) =>
          (await local()).query(predicate)
        ))
    ),
  vacancyStored: async () =>
    (await get('/api/vacancies/stored')) ?? {
      entries: (
        await (
          await local()
        ).query((row) => row.id?.startsWith('assignment-vacancy:'))
      )
        .sort((a, b) =>
          String(b.capturedAt).localeCompare(String(a.capturedAt))
        )
        .map((row) => ({ id: row.id, ...vacancyContent(row) })),
    },
  vacancyResumeExport: async (input) => {
    resumeExportOptions(input);
    const requestId = resumeExportRequestId(input.requestId);
    const result = await report('/api/vacancies/resume-export', input, {
      network: true,
      read: false,
    });
    return confirmedExport(result, requestId);
  },
  vacancyResumeExportStatus: async ({ requestId }) => {
    resumeExportRequestId(requestId);
    return confirmedExport(
      await get(
        `/api/vacancies/resume-export-status?requestId=${encodeURIComponent(requestId)}`
      ),
      requestId
    );
  },
  vacancyResumeExportCancel: async ({ requestId }) => {
    resumeExportRequestId(requestId);
    return confirmedExport(
      await report(
        '/api/vacancies/resume-export-cancel',
        { requestId },
        { network: true, read: false }
      ),
      requestId
    );
  },
  vacancyResumeExportsStored: async () => {
    const result = (await get('/api/vacancies/resume-exports-stored')) ?? {
      exports: (
        await (
          await local()
        ).query((row) => row.id?.startsWith('jobs-resume-export:'))
      ).slice(0, 100),
    };
    if (!Array.isArray(result.exports) || result.exports.length > 100) {
      invalidResumeExport();
    }
    return { exports: result.exports.map(resumeExportResult) };
  },
  vacancyResumeExportUrl: async ({ exportId, hash, name }) => {
    const query = new URLSearchParams({
      exportId: resumeExportId(exportId),
      hash: resumeHash(hash),
      name,
    });
    if (!/^resume\.(?:pdf|doc|rtf|html|md|txt|json|lino)$/u.test(name)) {
      invalidResumeExport();
    }
    return fileUrl?.(`/api/vacancies/resume-export-file?${query}`) ?? null;
  },
  ...Object.fromEntries(
    ['search', 'collect', 'cancel', 'resumes'].map((operation) => [
      `vacancy${operation[0].toUpperCase()}${operation.slice(1)}`,
      async (input = {}) =>
        confirmed(
          operation,
          (await report(`/api/vacancies/${operation}`, input, {
            network: true,
          })) ?? { ok: false, code: 'server-required' },
          input
        ),
    ])
  ),
});

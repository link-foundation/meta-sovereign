import { browserName } from '../browser/policy.js';
import { modelFingerprint } from '../automation/answer-model-context.js';
import { vacancyCacheRows } from '../assignments/vacancy-archive.js';
import { vacancyContent } from '../assignments/vacancy-content.js';
import { ensureLegacyVacancies } from '../assignments/vacancy-legacy-cache.js';
import { verifiedTechnologyCv } from './technology-cv.js';
import { createCvTechnologyService } from './cv-technology-service.js';
import { createCvWorkplaceReviewService } from './cv-workplace-review-service.js';
import { saveTechnologyRecord } from './technology-storage.js';
import {
  storedTechnologyCatalog,
  saveTechnologyCatalog,
  technologyFailure,
} from './technology-catalog.js';
import { jobsFailure } from './options.js';
import { analyzeTechnologies } from './technology-analysis.js';
import { confirmedTechnologyAnalysis } from './technology-result.js';
import { acknowledgedWrite, acknowledgedRead } from './acknowledged-store.js';

export const storedVacancies = async (store) => {
  const migration = await ensureLegacyVacancies(store);
  const rows = await vacancyCacheRows(store);
  const entries = [];
  for (const row of rows.sort((a, b) =>
    String(b.capturedAt).localeCompare(String(a.capturedAt))
  )) {
    const content = vacancyContent(row);
    if (
      row.id !== `assignment-vacancy:${await modelFingerprint(content.url)}`
    ) {
      throw jobsFailure(
        'cache-invalid',
        'A saved vacancy has an invalid identity.'
      );
    }
    entries.push({ id: row.id, ...content });
  }
  return { entries, ...migration };
};

const storedAnalysis = async (store, input) => {
  const browserSlot = browserName(input.browserSlot ?? 'jobs');
  const row = await store.get(`jobs-technology-analysis:${browserSlot}`);
  if (!row) {
    return { analysis: null };
  }
  const { fingerprint, capturedAt, ...content } = row.analysis ?? {};
  if (
    row.version !== 1 ||
    content.resume?.browserSlot !== browserSlot ||
    !Number.isFinite(Date.parse(capturedAt)) ||
    fingerprint !== (await modelFingerprint(content))
  ) {
    throw technologyFailure('cache');
  }
  return confirmedTechnologyAnalysis({ analysis: row.analysis });
};

export const createTechnologyService = ({
  store,
  artifactRoot,
  run,
  runApplicationReview,
  runInitialApplicationReview,
  cvPrepare = {},
}) => ({
  ...createCvWorkplaceReviewService({
    attach: cvPrepare.attach,
    store,
    artifactRoot,
    write: (operation) => acknowledgedWrite(store, run, operation),
    read: (operation) => acknowledgedRead(store, operation),
  }),
  ...createCvTechnologyService({
    store,
    artifactRoot,
    readVacancies: async () => (await storedVacancies(store)).entries,
    write: (operation, input) =>
      input.application === undefined
        ? acknowledgedWrite(store, run, operation)
        : runInitialApplicationReview(operation, input),
    writeApproval: (operation, input) => {
      if (input.application !== undefined) {
        return runInitialApplicationReview(operation, input);
      }
      return input.applicationExport === undefined
        ? acknowledgedWrite(store, run, operation)
        : runApplicationReview(operation, input);
    },
    writePairedReview: runApplicationReview,
    read: (operation) => acknowledgedRead(store, operation),
  }),
  'technology-catalog': () =>
    acknowledgedRead(store, () => storedTechnologyCatalog(store)),
  'technology-catalog-save': (input) =>
    acknowledgedWrite(store, run, () => saveTechnologyCatalog(store, input)),
  'technology-analysis-stored': (input) =>
    acknowledgedRead(store, () => storedAnalysis(store, input)),
  'technology-analyze': (input) =>
    acknowledgedWrite(store, run, async (signal) => {
      const browserSlot = browserName(input.browserSlot ?? 'jobs');
      const source = await verifiedTechnologyCv(
        { store, artifactRoot },
        { ...input, browserSlot }
      );
      const catalog = await storedTechnologyCatalog(store);
      if (input.revision !== catalog.revision) {
        throw technologyFailure('conflict');
      }
      const analysis = await analyzeTechnologies({
        catalog,
        vacancies: (await storedVacancies(store)).entries,
        cv: source.cv,
        signal,
        resume: source.identity,
      });
      signal.throwIfAborted();
      const id = `jobs-technology-analysis:${browserSlot}`;
      await saveTechnologyRecord(store, { id, version: 1, analysis });
      return { analysis };
    }),
});

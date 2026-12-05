import { browserName } from '../browser/policy.js';
import { modelFingerprint } from '../automation/answer-model-context.js';
import {
  storedTechnologyCatalog,
  technologyFailure,
} from './technology-catalog.js';
import { sanitizedResumeCv } from './resume-cv.js';
import {
  requireFreshBilingualSources,
  verifiedTechnologyCv,
} from './technology-cv.js';
import { observedVacancySpellings } from './technology-analysis.js';
import { buildCvTechnologyReview } from './cv-technology-review.js';
import {
  confirmedCvTechnologyReview,
  cvReviewApplication,
  fingerprintTechnologyReview,
  sameCvReviewApplication,
} from './cv-technology-result.js';
import { bilingualRefreshAfter } from './cv-watch-record.js';
import { saveTechnologyRecord } from './technology-storage.js';

export const storedBilingualCvReview = async (store, input) => {
  const browserSlot = browserName(input.browserSlot ?? 'jobs');
  const row = await store.get(`jobs-cv-technology-review:${browserSlot}`);
  if (!row) {
    return { review: null };
  }
  if (row.version !== 1) {
    throw technologyFailure('cache');
  }
  return confirmedCvTechnologyReview({ review: row.review }, { browserSlot });
};
const currentSources = async (options, input) => {
  if (!Array.isArray(input.exports) || input.exports.length !== 2) {
    throw technologyFailure('resume');
  }
  const sources = [];
  for (const selected of input.exports) {
    const source = await verifiedTechnologyCv(options, {
      ...selected,
      browserSlot: input.browserSlot,
    });
    sources.push({ ...source, cv: sanitizedResumeCv(source.cv).cv });
  }
  if (
    sources[0].identity.hash === sources[1].identity.hash ||
    new Set(sources.map((source) => source.cv.language)).size !== 2 ||
    JSON.stringify(sources).length > 4 * 1024 * 1024
  ) {
    throw technologyFailure('resume');
  }
  await requireFreshBilingualSources(options.store, input.browserSlot, sources);
  return sources;
};
const save = async (store, review) => {
  await confirmedCvTechnologyReview({ review });
  await saveTechnologyRecord(store, {
    id: `jobs-cv-technology-review:${review.sources[0].identity.browserSlot}`,
    version: 1,
    review,
  });
  return { review };
};
const readObservedSpellings = async (catalog, readVacancies, signal) =>
  observedVacancySpellings({
    catalog,
    vacancies: await readVacancies(),
    signal,
  });
const sameSpellings = (first, second) =>
  JSON.stringify(first) === JSON.stringify(second);
const sameSources = async (first, second) =>
  (await modelFingerprint(first)) === (await modelFingerprint(second));

const standaloneReview = (review) =>
  Boolean(review && !review.application && !review.applicationExport);

export const cvReviewEvidenceMatches = async (review, catalog, readVacancies) =>
  catalog.revision === review.catalog.revision &&
  sameSpellings(
    await readObservedSpellings(catalog, readVacancies),
    review.observed
  );

const draft = async ({
  sources,
  catalog,
  observed,
  signal,
  application,
  applicationExport,
  replannedFrom,
}) => {
  const report = buildCvTechnologyReview({ sources, catalog, observed });
  signal.throwIfAborted();
  return fingerprintTechnologyReview({
    sources,
    catalog,
    observed,
    report,
    status: 'draft',
    selected: [],
    createdAt: new Date().toISOString(),
    ...(application && { application }),
    ...(applicationExport && { applicationExport }),
    ...(replannedFrom && { replannedFrom }),
  });
};

const replanStandaloneReview = async (
  { store, artifactRoot, readVacancies },
  { browserSlot: slot, fingerprint, application },
  signal
) => {
  const browserSlot = browserName(slot ?? 'jobs');
  const { review } = await storedBilingualCvReview(store, { browserSlot });
  if (
    typeof fingerprint !== 'string' ||
    !/^[a-f0-9]{64}$/u.test(fingerprint) ||
    application !== undefined ||
    !standaloneReview(review) ||
    (review.fingerprint !== fingerprint &&
      !(review.status === 'draft' && review.replannedFrom === fingerprint))
  ) {
    throw technologyFailure('conflict');
  }
  if (await bilingualRefreshAfter(store, browserSlot, review.sources)) {
    throw technologyFailure('cv-refresh');
  }
  const sources = await currentSources(
    { store, artifactRoot },
    {
      browserSlot,
      exports: review.sources.map((source) => source.identity),
    }
  );
  if (!(await sameSources(sources, review.sources))) {
    throw technologyFailure('conflict');
  }
  const catalog = await storedTechnologyCatalog(store);
  const observed = await readObservedSpellings(catalog, readVacancies, signal);
  signal.throwIfAborted();
  if (
    review.replannedFrom === fingerprint ||
    (catalog.revision === review.catalog.revision &&
      sameSpellings(observed, review.observed))
  ) {
    return { review };
  }
  const next = await draft({
    sources,
    catalog,
    observed,
    signal,
    replannedFrom: fingerprint,
  });
  signal.throwIfAborted();
  return save(store, next);
};

const belongsToPairedExport = (review, paired) =>
  Boolean(
    review &&
    (review.applicationExport
      ? review.applicationExport === paired.requestId
      : [review.fingerprint, review.previousFingerprint].includes(
          paired.fingerprint
        ))
  );

const requireApplicationSource = (evidence, sources) => {
  if (
    !evidence ||
    !sources.some(
      ({ identity }) =>
        JSON.stringify(identity) === JSON.stringify(evidence.resume)
    )
  ) {
    throw technologyFailure('conflict');
  }
};

/** Rebuild the exact stale review while its approved pair export owns the workspace. */
export const prepareBilingualReviewRefresh = async (
  { store, artifactRoot, readVacancies },
  { browserSlot, resumes, refreshReview, applicationPreparation },
  signal
) => {
  const { review } = await storedBilingualCvReview(store, { browserSlot });
  if (
    review?.fingerprint !== refreshReview ||
    !review.sources.every(({ identity }) => resumes.includes(identity.hash)) ||
    !(await bilingualRefreshAfter(store, browserSlot, review.sources))
  ) {
    throw technologyFailure('conflict');
  }
  return async (exports) => {
    const sources = await currentSources(
      { store, artifactRoot },
      {
        browserSlot,
        exports: review.sources.map(({ identity }) =>
          exports.find(({ hash }) => hash === identity.hash)
        ),
      }
    );
    const catalog = await storedTechnologyCatalog(store);
    const observed = await readObservedSpellings(
      catalog,
      readVacancies,
      signal
    );
    const next = await draft({
      sources,
      catalog,
      observed,
      signal,
      replannedFrom:
        !applicationPreparation && standaloneReview(review)
          ? refreshReview
          : undefined,
    });
    const current = await storedBilingualCvReview(store, { browserSlot });
    if (current.review?.fingerprint !== refreshReview) {
      throw technologyFailure('conflict');
    }
    signal.throwIfAborted();
    await save(store, next);
    return next.fingerprint;
  };
};

export const createCvTechnologyService = ({
  store,
  artifactRoot,
  readVacancies,
  write,
  writeApproval,
  writePairedReview,
  read,
}) => ({
  'technology-review-stored': (input) =>
    read(async () => {
      const { review } = await storedBilingualCvReview(store, input);
      const refreshAfter =
        review &&
        (await bilingualRefreshAfter(
          store,
          review.sources[0].identity.browserSlot,
          review.sources
        ));
      return { review, ...(refreshAfter && { refreshAfter }) };
    }),
  'technology-review-evidence': (input, paired) =>
    read(async () => {
      const { fingerprint } = input;
      if (
        typeof fingerprint !== 'string' ||
        !/^[a-f0-9]{64}$/u.test(fingerprint)
      ) {
        throw technologyFailure('conflict');
      }
      const { review } = await storedBilingualCvReview(store, input);
      if (
        review?.fingerprint !== fingerprint ||
        (!standaloneReview(review) && review.status !== 'draft') ||
        (paired && !belongsToPairedExport(review, paired))
      ) {
        return { fingerprint, state: 'superseded' };
      }
      const evidence = await storedTechnologyCatalog(store)
        .then((catalog) =>
          cvReviewEvidenceMatches(review, catalog, readVacancies)
        )
        .then(
          (unchanged) => ({ unchanged }),
          (error) => ({ error })
        );
      // A native editor can confirm a Save while vacancy evidence is read.
      const refreshAfter = await bilingualRefreshAfter(
        store,
        review.sources[0].identity.browserSlot,
        review.sources
      );
      if (refreshAfter) {
        return { fingerprint, state: 'stale', refreshAfter };
      }
      if ('error' in evidence) {
        throw evidence.error;
      }
      return { fingerprint, state: evidence.unchanged ? 'current' : 'stale' };
    }),
  'technology-review': (input) =>
    write(async (signal, evidence) => {
      const browserSlot = browserName(input.browserSlot ?? 'jobs');
      const catalog = await storedTechnologyCatalog(store);
      if (input.revision !== catalog.revision) {
        throw technologyFailure('conflict');
      }
      const sources = await currentSources(
        { store, artifactRoot },
        { ...input, browserSlot }
      );
      const application =
        input.application === undefined
          ? undefined
          : cvReviewApplication(input.application);
      if (application) {
        requireApplicationSource(evidence, sources);
      }
      const observed = await readObservedSpellings(
        catalog,
        readVacancies,
        signal
      );
      if (application) {
        const { review } = await storedBilingualCvReview(store, {
          browserSlot,
        });
        if (
          review?.status === 'draft' &&
          sameCvReviewApplication(application, review.application) &&
          catalog.revision === review.catalog.revision &&
          sameSpellings(observed, review.observed) &&
          (await sameSources(sources, review.sources))
        ) {
          signal.throwIfAborted();
          return { review };
        }
      }
      const next = await draft({
        sources,
        catalog,
        observed,
        signal,
        application,
      });
      signal.throwIfAborted();
      return save(store, next);
    }, input),
  'technology-review-replan': (input) => {
    if (input.applicationExport === undefined) {
      return write(
        (signal) =>
          replanStandaloneReview(
            { store, artifactRoot, readVacancies },
            input,
            signal
          ),
        {}
      );
    }
    return writePairedReview(async (signal, _, paired) => {
      const browserSlot = paired.scope.browserSlot;
      const { review } = await storedBilingualCvReview(store, { browserSlot });
      if (
        review?.status !== 'draft' ||
        !belongsToPairedExport(review, paired)
      ) {
        throw technologyFailure('conflict');
      }
      const sources = await currentSources(
        { store, artifactRoot },
        {
          browserSlot,
          exports: review.sources.map((source) => source.identity),
        }
      );
      if (!(await sameSources(sources, review.sources))) {
        throw technologyFailure('conflict');
      }
      const catalog = await storedTechnologyCatalog(store);
      const observed = await readObservedSpellings(
        catalog,
        readVacancies,
        signal
      );
      if (
        review.applicationExport === paired.requestId &&
        catalog.revision === review.catalog.revision &&
        sameSpellings(observed, review.observed)
      ) {
        signal.throwIfAborted();
        return { review };
      }
      const next = await draft({
        sources,
        catalog,
        observed,
        signal,
        applicationExport: paired.requestId,
      });
      signal.throwIfAborted();
      return save(store, next);
    }, input);
  },
  'technology-review-save': (input) =>
    writeApproval(async (signal, evidence, paired) => {
      const browserSlot = browserName(input.browserSlot ?? 'jobs');
      const { review } = await storedBilingualCvReview(store, { browserSlot });
      const catalog = await storedTechnologyCatalog(store);
      const scoped =
        input.applicationExport !== undefined ||
        input.application !== undefined;
      const replay =
        scoped &&
        review?.status === 'reviewed' &&
        review.previousFingerprint === input.fingerprint;
      if (
        !review ||
        (review.applicationExport && !paired) ||
        (paired && !belongsToPairedExport(review, paired)) ||
        !sameCvReviewApplication(input.application, review.application) ||
        (!replay &&
          (review.fingerprint !== input.fingerprint ||
            (scoped && review.status !== 'draft'))) ||
        catalog.revision !== review.catalog.revision ||
        !Array.isArray(input.selected) ||
        !input.selected.length ||
        review.report.blockers.length ||
        (replay &&
          JSON.stringify(review.selected.slice().sort()) !==
            JSON.stringify(input.selected.slice().sort()))
      ) {
        throw technologyFailure('conflict');
      }
      const sources = await currentSources(
        { store, artifactRoot },
        {
          browserSlot,
          exports: review.sources.map((source) => source.identity),
        }
      );
      if (review.application) {
        requireApplicationSource(evidence, sources);
      }
      if (!(await sameSources(sources, review.sources))) {
        throw technologyFailure('conflict');
      }
      if (replay) {
        return confirmedCvTechnologyReview(
          { review },
          { ...input, revision: catalog.revision }
        );
      }
      const observed = await readObservedSpellings(
        catalog,
        readVacancies,
        signal
      );
      if (!sameSpellings(observed, review.observed)) {
        throw technologyFailure('conflict');
      }
      const { fingerprint: _old, ...content } = review;
      const next = await fingerprintTechnologyReview({
        ...content,
        selected: input.selected,
        previousFingerprint: review.fingerprint,
        status: 'reviewed',
        reviewedAt: new Date().toISOString(),
      });
      await confirmedCvTechnologyReview(
        { review: next },
        { ...input, revision: catalog.revision }
      );
      signal.throwIfAborted();
      return save(store, next);
    }, input),
});

import {
  resumeExportOptions,
  resumeExportRequestId,
} from './resume-export-options.js';
import {
  resumeExportResult,
  invalidResumeExport,
} from './resume-export-result.js';
import { jobsFailure } from './options.js';
import { technologyFailure } from './technology-catalog.js';

const jobId = (id) => `jobs-resume-request:${resumeExportRequestId(id)}`;
const applicationExportConflict = () =>
  jobsFailure('export-conflict', 'Use an export from this application.');
const validTotals = (raw) =>
  !(
    (raw.total !== null &&
      (!Number.isInteger(raw.total) || raw.total < 1 || raw.total > 100)) ||
    !Array.isArray(raw.results) ||
    raw.results.length > (raw.total ?? 0) ||
    (raw.state === 'completed' &&
      (!raw.total || raw.results.length !== raw.total))
  );
const requireExportPair = (pair, results, total, completed = false) => {
  if (
    pair &&
    ((total !== null && total !== pair.length) ||
      results.some(({ hash, browserSlot }, index) => {
        const expected = pair[index];
        return hash !== expected?.hash || browserSlot !== expected.browserSlot;
      }) ||
      (completed && (results.length !== pair.length || total !== pair.length)))
  ) {
    throw jobsFailure('export-selection', 'The selected CV exports changed.');
  }
};
const refreshReceipt = (raw) => {
  const receipt = raw.reviewRefresh;
  if (receipt === undefined) {
    return {};
  }
  if (raw.state === 'completed' && raw.total === 2) {
    if (
      receipt?.state === 'rebuilt' &&
      typeof receipt.fingerprint === 'string' &&
      /^[a-f0-9]{64}$/u.test(receipt.fingerprint ?? '')
    ) {
      return {
        reviewRefresh: {
          state: 'rebuilt',
          fingerprint: receipt.fingerprint,
          ...(receipt.applicationRequestId !== undefined && {
            applicationRequestId: resumeExportRequestId(
              receipt.applicationRequestId
            ),
          }),
        },
      };
    }
    if (
      receipt?.state === 'failed' &&
      typeof receipt.code === 'string' &&
      /^jobs-[a-z\d-]+$/u.test(receipt.code ?? '')
    ) {
      return { reviewRefresh: { state: 'failed', code: receipt.code } };
    }
  }
  return invalidResumeExport();
};
export const resumeExportJob = (raw) => {
  if (
    !raw ||
    !['running', 'completed', 'failed', 'stopped', 'interrupted'].includes(
      raw.state
    ) ||
    !validTotals(raw) ||
    (raw.waitingForLogin !== undefined &&
      (raw.waitingForLogin !== true ||
        raw.state !== 'running' ||
        raw.total !== null)) ||
    (raw.code !== null &&
      (typeof raw.code !== 'string' ||
        !/^(?:jobs|assignment)-[a-z\d-]+$/u.test(raw.code)))
  ) {
    invalidResumeExport();
  }
  const results = raw.results.map(resumeExportResult);
  if (new Set(results.map((result) => result.hash)).size !== results.length) {
    invalidResumeExport();
  }
  return {
    requestId: resumeExportRequestId(raw.requestId),
    state: raw.state,
    total: raw.total,
    results,
    code: raw.code,
    ...(raw.waitingForLogin && { waitingForLogin: true }),
    ...refreshReceipt(raw),
  };
};

const rebuildReview = async (rebuild, results, application) => {
  try {
    return {
      state: 'rebuilt',
      fingerprint: await rebuild(results),
      ...(application && {
        applicationRequestId: application.applicationRequestId,
      }),
    };
  } catch (error) {
    const code = /^jobs-[a-z\d-]+$/u.test(error?.code ?? '')
      ? error.code
      : 'jobs-technology-cv-refresh';
    return { state: 'failed', code };
  }
};

/** Durable IDs recover reads only; neither a restart nor a lost POST replays exports. */
export const createResumeExportControl = ({
  store,
  run,
  read,
  occupied,
  prepareReviewRefresh,
  openApplicationEditor,
  runInStandaloneEditor,
}) => {
  let current;
  const uncertain = new Set();
  let tail = Promise.resolve();
  const enqueue = (operation) => {
    const next = tail.then(operation);
    tail = next.catch(() => {});
    return next;
  };
  const loadRequest = async (requestId, expectedApplication) => {
    const id = jobId(requestId);
    const raw = await store.get(id);
    if (!expectedApplication) {
      return raw;
    }
    if (
      raw?.version !== 1 ||
      raw.id !== id ||
      typeof raw.signature !== 'string'
    ) {
      throw applicationExportConflict();
    }
    const options = resumeExportOptions(JSON.parse(raw.signature));
    if (
      !options.applicationPreparation ||
      options.browserSlot !== expectedApplication.browserSlot
    ) {
      throw applicationExportConflict();
    }
    const saved = await openApplicationEditor.scope(options);
    if (
      saved.applicationRequestId !== expectedApplication.applicationRequestId ||
      saved.applicationUrl !== expectedApplication.applicationUrl
    ) {
      throw applicationExportConflict();
    }
    return raw;
  };
  const status = async ({ requestId }, application) => {
    const raw = await loadRequest(requestId, application);
    if (raw?.version !== 1 || raw.id !== jobId(requestId)) {
      throw jobsFailure(
        'export-missing',
        'This export request is not recoverable.'
      );
    }
    const job = resumeExportJob(raw);
    const {
      waitingForLogin: _waitingForLogin,
      reviewRefresh: _reviewRefresh,
      ...settled
    } = job;
    if (uncertain.has(requestId)) {
      return {
        ...settled,
        state: 'interrupted',
        code: 'jobs-export-durability',
      };
    }
    if (job.state === 'running' && current?.requestId !== requestId) {
      return {
        ...settled,
        state: 'interrupted',
        code: 'jobs-export-interrupted',
      };
    }
    return job;
  };
  const start = async (input, admissionSignal, standalone) => {
    admissionSignal?.throwIfAborted();
    const requestId = resumeExportRequestId(input.requestId);
    const options = resumeExportOptions(input);
    const pair = options.resumes?.map((hash) => ({
      hash,
      browserSlot: options.browserSlot,
    }));
    const signature = JSON.stringify(
      standalone
        ? { ...options, standalonePreparation: standalone.requestId }
        : options
    );
    const id = jobId(requestId);
    const previous = await store.get(id);
    if (previous) {
      if (previous.signature !== null && previous.signature !== signature) {
        throw jobsFailure(
          'export-conflict',
          'This request ID belongs to different export settings.'
        );
      }
      return status({ requestId });
    }
    const application = options.applicationPreparation
      ? await openApplicationEditor.scope(options)
      : null;
    admissionSignal?.throwIfAborted();
    if (current) {
      throw jobsFailure('busy', 'Another resume export is still owned.');
    }
    let admitted;
    let rejected;
    const admission = new Promise((resolve, reject) => {
      admitted = resolve;
      rejected = reject;
    });
    const job = {
      requestId,
      state: 'running',
      total: null,
      results: [],
      code: null,
    };
    const save = async () => {
      await store.put({ id, version: 1, signature, ...resumeExportJob(job) });
      await store.flush?.();
    };
    const owned = { requestId, controller: new AbortController() };
    current = owned;
    const runExport = (operation) => {
      if (standalone) {
        return runInStandaloneEditor(operation, standalone);
      }
      return application
        ? openApplicationEditor.run(operation, application)
        : run(operation);
    };
    const task = runExport(async (workspaceSignal) => {
      const signal = globalThis.AbortSignal.any([
        workspaceSignal,
        owned.controller.signal,
      ]);
      const {
        refreshReview,
        applicationPreparation: _applicationPreparation,
        ...providerOptions
      } = options;
      const rebuild =
        refreshReview && (await prepareReviewRefresh(options, signal));
      signal.throwIfAborted();
      admissionSignal?.throwIfAborted();
      await save();
      admitted(resumeExportJob(job));
      const admissionCancelled = admissionSignal?.aborted;
      try {
        if (admissionCancelled) {
          throw jobsFailure('export-cancelled', 'The export was stopped.');
        }
        await read(
          {
            ...providerOptions,
            signal,
            ...((application || standalone) && { dedicated: true }),
          },
          async (change) => {
            const total = change.total ?? job.total;
            const results = change.result
              ? [...job.results, resumeExportResult(change.result)]
              : job.results;
            requireExportPair(pair, results, total);
            if (change.waitingForLogin) {
              job.waitingForLogin = true;
            }
            if (change.total !== undefined) {
              job.total = change.total;
              delete job.waitingForLogin;
            }
            if (change.result) {
              job.results = results;
            }
            await save();
          }
        );
        signal.throwIfAborted();
        requireExportPair(pair, job.results, job.total, true);
        if (rebuild) {
          job.reviewRefresh = await rebuildReview(
            rebuild,
            job.results,
            application
          );
        }
        job.state = 'completed';
      } catch (error) {
        job.state = signal.aborted || admissionCancelled ? 'stopped' : 'failed';
        job.code = /^(?:jobs|assignment)-[a-z\d-]+$/u.test(error.code ?? '')
          ? error.code
          : 'jobs-export-unavailable';
      }
      delete job.waitingForLogin;
      try {
        await save();
      } catch (error) {
        uncertain.add(requestId);
        throw error;
      }
    });
    owned.task = task;
    task.catch(rejected).finally(() => {
      if (current === owned) {
        current = null;
      }
    });
    return admission;
  };
  return {
    status,
    drain: async ({ requestId }) => {
      if (current?.requestId === requestId) {
        await current.task.catch(() => {});
      }
      return status({ requestId });
    },
    start: (input, admissionSignal) =>
      enqueue(() => start(input, admissionSignal)),
    startInStandaloneEditor: (input, admissionSignal, preparation) =>
      enqueue(() => start(input, admissionSignal, preparation)),
    reviewScope: async ({ applicationExport, browserSlot }) => {
      const requestId = resumeExportRequestId(applicationExport);
      const id = jobId(requestId);
      const raw = await store.get(id);
      if (
        raw?.version !== 1 ||
        raw.id !== id ||
        raw.state !== 'completed' ||
        typeof raw.signature !== 'string'
      ) {
        throw technologyFailure('conflict');
      }
      if (current?.requestId === requestId) {
        await current.task;
      }
      const { reviewRefresh } = await status({ requestId });
      if (
        reviewRefresh?.state !== 'rebuilt' ||
        !reviewRefresh.applicationRequestId
      ) {
        throw technologyFailure('conflict');
      }
      const options = resumeExportOptions(JSON.parse(raw.signature));
      if (
        !options.applicationPreparation ||
        options.browserSlot !== (browserSlot ?? 'jobs')
      ) {
        throw technologyFailure('conflict');
      }
      const scope = await openApplicationEditor.scope(options);
      if (scope.applicationRequestId !== reviewRefresh.applicationRequestId) {
        throw technologyFailure('conflict');
      }
      return { scope, fingerprint: reviewRefresh.fingerprint, requestId };
    },
    cancel: (input, application) =>
      enqueue(async () => {
        const requestId = resumeExportRequestId(input.requestId);
        const scopedRequest =
          application && (await loadRequest(requestId, application));
        if (current?.requestId === requestId) {
          const owned = current;
          owned.controller.abort();
          await owned.task.catch(() => {});
          return status({ requestId });
        }
        const id = jobId(requestId);
        if (scopedRequest || (await store.get(id))) {
          if (uncertain.has(requestId)) {
            await store.flush?.();
            uncertain.delete(requestId);
          }
          return status({ requestId });
        }
        if (occupied()) {
          throw jobsFailure(
            'busy',
            'Another vacancy operation still owns this workspace.'
          );
        }
        const job = {
          requestId,
          state: 'stopped',
          total: null,
          results: [],
          code: 'jobs-export-cancelled',
        };
        uncertain.add(requestId);
        await store.put({ id, version: 1, signature: null, ...job });
        await store.flush?.();
        uncertain.delete(requestId);
        return resumeExportJob(job);
      }),
  };
};

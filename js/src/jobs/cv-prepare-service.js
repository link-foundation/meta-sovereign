import { attachCvWatchBrowser } from './cv-watch-browser.js';
import {
  observeNativeCvAbout,
  prepareNativeCvAbout,
} from './cv-prepare-browser.js';
import {
  observeNativeCvWorkplace,
  prepareNativeCvWorkplace,
} from './cv-prepare-workplace.js';
import { cvPrepareSource } from './cv-prepare-source.js';
import { observeCvPreparationSave } from './cv-prepare-observation.js';
import { resolveHhAliasWorkplace } from './cv-experience-workplace-resolve.js';
import {
  cvPrepareOptions,
  cvPrepareResult,
  cvPrepareFailure,
  cvPrepareIdentity,
  cvPrepareStatus,
  resolvesCvAliasWorkplace,
} from './cv-prepare-record.js';
import { saveTechnologyRecord } from './technology-storage.js';
import { browserName } from '../browser/policy.js';
import { resumeExportRequestId } from './resume-export-options.js';

const recordId = (id) => `jobs-cv-prepare:${resumeExportRequestId(id)}`;
const prepareNativeCvChange = (input) =>
  input.change.field === 'about'
    ? (input.observeExisting ? observeNativeCvAbout : prepareNativeCvAbout)(
        input
      )
    : (input.observeExisting
        ? observeNativeCvWorkplace
        : prepareNativeCvWorkplace)(input);
const admissions = new WeakMap();
const assertRunning = (stopped) => {
  if (stopped) {
    throw cvPrepareFailure('stopped');
  }
};
const preparationLane = (store) => {
  let lane = admissions.get(store);
  if (!lane) {
    lane = { tail: Promise.resolve(), current: null, cancellations: new Map() };
    admissions.set(store, lane);
  }
  return lane;
};
const enqueuePreparation = (lane, operation) => {
  const task = lane.tail.then(operation);
  lane.tail = task.catch(() => {});
  return task;
};
const cancelPreparation = async ({ store, lane, status }, input) => {
  const identity = cvPrepareIdentity(input);
  if (await store.get(recordId(identity.requestId))) {
    // Issued work is reported accurately. This operation never closes,
    // undoes or calls native Cancel on an existing provider draft.
    return status(identity);
  }
  const startedAt = new Date().toISOString();
  const row = {
    id: recordId(identity.requestId),
    ...identity,
    version: 1,
    state: 'cancelled',
    providerSaved: false,
    hash: null,
    language: null,
    code: 'jobs-cv-cancelled',
    startedAt,
    updatedAt: startedAt,
  };
  const result = cvPrepareResult(row, identity);
  const durable = (async () => {
    await saveTechnologyRecord(store, row);
    await saveTechnologyRecord(store, {
      id: `jobs-cv-prepare-latest:${identity.browserSlot}`,
      requestId: identity.requestId,
    });
  })();
  lane.cancellations.set(identity.requestId, durable);
  try {
    await durable;
  } finally {
    lane.cancellations.delete(identity.requestId);
  }
  return result;
};
export const createCvPrepareService = ({
  store,
  artifactRoot,
  applicationArtifactRoot,
  readVacancies,
  run,
  runWithEditor = run,
  attach = attachCvWatchBrowser,
  openEditor,
  prepare = prepareNativeCvChange,
  observeSave = observeCvPreparationSave,
  refreshPair,
}) => {
  const lane = preparationLane(store);
  let stopped = false;
  let ownedObservation;
  const enqueue = (operation) => enqueuePreparation(lane, operation);
  const status = async (input) => {
    const browserSlot = browserName(input.browserSlot ?? 'jobs');
    const requestId =
      input.requestId ??
      (await store.get(`jobs-cv-prepare-latest:${browserSlot}`))?.requestId;
    if (!requestId) {
      return { preparation: null };
    }
    await lane.cancellations.get(requestId);
    const raw = await store.get(recordId(requestId));
    if (!raw) {
      return { preparation: null };
    }
    const answer = cvPrepareResult(raw, {
      ...input,
      browserSlot,
      requestId,
    });
    return cvPrepareStatus(answer, lane.current === requestId);
  };
  const start = async (options, observation, active) => {
    assertRunning(stopped);
    const previous = await store.get(recordId(options.requestId));
    if (previous) {
      if (previous.state === 'cancelled') {
        return status(options);
      }
      if (
        JSON.stringify(cvPrepareOptions(previous, { stored: true })) !==
        JSON.stringify(options)
      ) {
        throw cvPrepareFailure('conflict');
      }
      return status(options);
    }
    if (active && !active()) {
      return;
    }
    {
      const startedAt = new Date().toISOString();
      let record = {
        id: recordId(options.requestId),
        ...options,
        version: 1,
        hash: null,
        language: options.changeId.split(':')[0],
        state: 'starting',
        providerSaved: false,
        startedAt,
        updatedAt: startedAt,
        code: null,
      };
      const saveState = async ({
        state,
        code = null,
        ownerSave,
        refreshExport,
      }) => {
        const next = {
          ...record,
          state,
          code,
          providerSaved: state === 'saved',
          ...(ownerSave && { ownerSave }),
          ...(refreshExport && { refreshExport }),
          updatedAt: new Date().toISOString(),
        };
        const receipt = cvPrepareResult(next);
        await saveTechnologyRecord(store, next);
        record = next;
        if (state === 'awaiting-save' || state === 'waiting-login') {
          observation.admission.resolve(receipt);
        }
      };
      const save = (state, code) => saveState({ state, code });
      lane.current = options.requestId;
      let editorReleased = false;
      try {
        await save('starting');
        await saveTechnologyRecord(store, {
          id: `jobs-cv-prepare-latest:${options.browserSlot}`,
          requestId: options.requestId,
        });
        const separateEditor =
          options.openEditor ||
          (options.applicationRequestId && options.editorBrowserSlot);
        const runPreparation = separateEditor ? runWithEditor : run;
        await runPreparation(
          async (workerSignal) => {
            const signal = observation
              ? globalThis.AbortSignal.any([
                  workerSignal,
                  observation.controller.signal,
                ])
              : workerSignal;
            signal.throwIfAborted();
            const sources = {
              store,
              artifactRoot,
              applicationArtifactRoot,
              readVacancies,
            };
            const change = await cvPrepareSource(sources, options);
            record = {
              ...record,
              hash: change.hash,
              ...(change.plan?.operation === 'copy'
                ? { operation: 'copy' }
                : {}),
            };
            signal.throwIfAborted();
            const prepareSession = async (session) => {
              signal.throwIfAborted();
              const check = () => signal.throwIfAborted();
              const target = resolvesCvAliasWorkplace(options)
                ? await resolveHhAliasWorkplace({ session, change, check })
                : change;
              if (target !== change) {
                record = {
                  ...record,
                  resolvedRecordId: target.workplace.recordId,
                };
                await save(record.state);
              }
              check();
              const result = await prepare({
                session,
                change: target,
                check,
                phase: save,
                ...(options.observeExisting && { observeExisting: true }),
                ...(observation && {
                  withPrepared: (prepared) =>
                    observeSave({
                      store,
                      options,
                      session,
                      change: target,
                      prepared,
                      signal,
                      update: saveState,
                    }),
                }),
              });
              if (!observation) {
                signal.throwIfAborted();
                await save('prepared');
              } else if (!record.providerSaved) {
                await saveState(
                  result ?? {
                    state: 'save-unconfirmed',
                    code: 'jobs-cv-observer',
                  }
                );
              }
            };
            if (options.openEditor) {
              await openEditor({
                store,
                sourceSlot: options.browserSlot,
                hash: change.hash,
                language: record.language,
                signal,
                phase: save,
                ...(options.observeExisting && { observeExisting: true }),
                run: async (session) => {
                  await cvPrepareSource(sources, options);
                  await prepareSession(session);
                },
              });
              return;
            }
            const session = await attach(
              options.editorBrowserSlot
                ? {
                    ...options,
                    sourceBrowserSlot: options.browserSlot,
                    browserSlot: options.editorBrowserSlot,
                  }
                : options
            );
            try {
              await prepareSession(session);
            } finally {
              await session.detach();
            }
          },
          separateEditor ? options : undefined
        );
        editorReleased = true;
        if (record.providerSaved && options.refreshExportId) {
          const signal = observation.controller.signal;
          const refreshExport = await Promise.resolve()
            .then(() => {
              signal.throwIfAborted();
              return refreshPair(record, signal);
            })
            .then(
              () => ({ state: 'started' }),
              (error) => ({
                state: 'failed',
                code: /^jobs-[a-z\d-]+$/u.test(error?.code ?? '')
                  ? error.code
                  : signal.aborted
                    ? 'jobs-export-cancelled'
                    : 'jobs-export-unavailable',
              })
            );
          await saveState({ state: 'saved', refreshExport });
        }
      } catch (error) {
        if (editorReleased) {
          throw error;
        }
        if (record.providerSaved) {
          await save('saved', 'jobs-cv-editor-release');
          return status(options);
        }
        const code = /^jobs-[a-z\d-]+$/u.test(error.code ?? '')
          ? error.code
          : 'jobs-cv-prepare';
        const failed = ['starting', 'waiting-login'].includes(record.state)
          ? 'failed'
          : 'uncertain';
        const watching = ['awaiting-save', 'verifying'].includes(record.state);
        if (record.state === 'waiting-login' && error.name === 'AbortError') {
          await save('observation-stopped');
        } else {
          await save(watching ? 'save-unconfirmed' : failed, code);
        }
      } finally {
        lane.current = null;
      }
      return status(options);
    }
  };

  const admit = async (input, active) => {
    const options = cvPrepareOptions(input);
    const previous = lane.observation;
    if (previous?.options.requestId === options.requestId) {
      if (JSON.stringify(previous.options) !== JSON.stringify(options)) {
        throw cvPrepareFailure('conflict');
      }
      await previous.admission.promise;
      return status(options);
    }
    if (!options.observeSave) {
      return enqueue(() => start(options, undefined, active));
    }
    if (previous) {
      throw cvPrepareFailure('busy');
    }
    const observation = {
      options,
      controller: new AbortController(),
      admission: Promise.withResolvers(),
    };
    lane.observation = observation;
    ownedObservation = observation;
    observation.task = enqueue(() => start(options, observation, active));
    void observation.task
      .then(observation.admission.resolve, observation.admission.reject)
      .finally(() => {
        if (lane.observation === observation) {
          lane.observation = null;
        }
        if (ownedObservation === observation) {
          ownedObservation = undefined;
        }
      });
    return observation.admission.promise;
  };

  const cancel = async (input) => {
    const { requestId, browserSlot } = cvPrepareIdentity(input);
    const observation = lane.observation;
    if (
      observation?.options.requestId === requestId &&
      observation.options.browserSlot === browserSlot
    ) {
      observation.controller.abort();
      await observation.task;
      return status(input);
    }
    return enqueue(() => {
      assertRunning(stopped);
      return cancelPreparation({ store, lane, status }, input);
    });
  };

  const resumeCvAliasRefresh = (identity, active) => {
    if (lane.current || lane.observation || !active()) {
      return;
    }
    return enqueue(async () => {
      const raw = await store.get(recordId(identity.requestId));
      if (
        !raw ||
        raw.refreshExport ||
        stopped ||
        !active() ||
        lane.observation
      ) {
        return;
      }
      const { preparation } = cvPrepareStatus(
        cvPrepareResult(raw, identity),
        false
      );
      if (
        !preparation?.providerSaved ||
        preparation.reviewKind !== undefined ||
        !preparation.openEditor ||
        preparation.refreshExport?.state !== 'interrupted'
      ) {
        return;
      }
      const job = await refreshPair(preparation);
      await saveTechnologyRecord(store, {
        ...raw,
        refreshExport: {
          state: job.state === 'interrupted' ? 'interrupted' : 'started',
        },
        updatedAt: new Date().toISOString(),
      });
      return true;
    });
  };

  return {
    resumeCvAliasRefresh,
    stop: () => {
      stopped = true;
      ownedObservation?.controller.abort();
      return lane.tail;
    },
    operations: {
      'cv-prepare': admit,
      'cv-prepare-cancel': cancel,
      'cv-prepare-status': status,
      'cv-prepare-drain': async (input) => {
        const { requestId, browserSlot } = cvPrepareIdentity(input);
        const observation = lane.observation;
        if (
          observation?.options.requestId === requestId &&
          observation.options.browserSlot === browserSlot
        ) {
          await observation.task;
        }
        return status(input);
      },
    },
  };
};

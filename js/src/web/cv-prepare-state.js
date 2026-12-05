import { useEffect, useRef, useState } from 'react';
import { cvPreparationActive } from '../jobs/cv-prepare-record.js';

const activePreparation = (receipt) =>
  cvPreparationActive(receipt?.state) ||
  receipt?.refreshExport?.state === 'starting';

export const useCvPreparation = ({ api, values, run, maintenanceSlot }) => {
  const [preparation, setPreparation] = useState(null);
  const [cancellation, setCancellation] = useState(null);
  const [pendingId, setPendingId] = useState(null);
  const [lastQueueRefusal, setLastQueueRefusal] = useState(null);
  const [ready, setReady] = useState(false);
  const pending = useRef(null);
  const permitted = useRef(false);
  const cancelling = useRef(null);
  const generation = useRef(0);
  const revision = useRef(0);
  const browserSlot = values.browserSlot;
  const key = `meta-sovereign:cv-preparation:${browserSlot}`;
  const accept = (answer, requestId) => {
    const terminal = !activePreparation(answer.preparation);
    const cancelled = answer.preparation?.state === 'cancelled';
    const known = !requestId || Boolean(answer.preparation);
    setPreparation(answer.preparation);
    setCancellation(cancelled ? answer.preparation : null);
    permitted.current = terminal && known;
    setReady(permitted.current);
    if (answer.preparation && terminal) {
      globalThis.localStorage?.removeItem(key);
      pending.current = null;
      setPendingId(null);
    }
  };
  const load = async (requestId) => {
    const current = generation.current;
    const read = ++revision.current;
    const answer = await api.vacancyCvPrepareStatus({
      browserSlot,
      ...(requestId ? { requestId } : {}),
    });
    if (current === generation.current && read === revision.current) {
      accept(answer, requestId);
    }
    return answer;
  };
  useEffect(() => {
    generation.current++;
    setPreparation(null);
    setCancellation(null);
    setPendingId(null);
    setReady(false);
    permitted.current = false;
    try {
      pending.current = globalThis.localStorage?.getItem(key) ?? null;
      setPendingId(pending.current);
      void load(pending.current).catch(() => {});
    } catch {
      // Recovery stays blocked if the pending durable intent cannot be read.
    }
    return () => {
      generation.current++;
    };
  }, [api, browserSlot]);
  const observing =
    preparation?.observeSave === true && activePreparation(preparation);
  const observedId = observing ? preparation.requestId : null;
  const monitoring = maintenanceSlot === browserSlot;
  const monitoredEditorId =
    monitoring && preparation?.openEditor ? observedId : null;
  useEffect(() => {
    if (!observedId && !monitoring) {
      return;
    }
    let timer;
    let disposed = false;
    const interval = observedId ? 1000 : 3000;
    const poll = async () => {
      if (observedId ? observedId !== cancelling.current : !pending.current) {
        await load(observedId).catch(() => {});
      }
      if (!disposed) {
        timer = globalThis.setTimeout(poll, interval);
      }
    };
    timer = globalThis.setTimeout(poll, interval);
    return () => {
      disposed = true;
      globalThis.clearTimeout(timer);
    };
  }, [api, browserSlot, observedId, monitoring]);
  const prepare = (review, change, options = {}) =>
    run('cv-prepare', async () => {
      if (!permitted.current) {
        throw new Error('jobs-cv-recovery');
      }
      const current = generation.current;
      const requestId = globalThis.crypto.randomUUID();
      if (!globalThis.localStorage) {
        throw new Error('jobs-cv-recovery');
      }
      globalThis.localStorage.setItem(key, requestId);
      revision.current++;
      permitted.current = false;
      setReady(false);
      setPreparation(null);
      setCancellation(null);
      setPendingId(requestId);
      pending.current = requestId;
      const input = {
        browserSlot,
        requestId,
        fingerprint: review.fingerprint,
        changeId: change.id,
        ...(options.recordId ? { recordId: options.recordId } : {}),
        ...(options.reviewKind ? { reviewKind: options.reviewKind } : {}),
        ...(options.operation ? { operation: options.operation } : {}),
        ...(options.observeSave ? { observeSave: true } : {}),
        ...(options.observeExisting ? { observeExisting: true } : {}),
        ...(options.refreshAfterSave && {
          refreshExportId: globalThis.crypto.randomUUID(),
        }),
        ...(options.openEditor && { openEditor: true }),
        ...(options.reviewKind === 'application-alias' ||
        options.reviewKind === 'application-bilingual'
          ? {
              applicationUrl: options.application?.url ?? review.url,
              applicationRequestId:
                options.application?.requestId ?? review.requestId,
              ...(options.editorBrowserSlot && {
                editorBrowserSlot: options.editorBrowserSlot,
              }),
            }
          : {}),
      };
      const request = options.queued
        ? api.vacancyCvWorkplaceQueuePrepare({ ...input, next: true })
        : api.vacancyCvPrepare(input);
      const answer = await request.catch(async (error) => {
        if (
          error.message === 'jobs-cv-workplace-pending' &&
          current === generation.current &&
          pending.current === requestId
        ) {
          if (globalThis.localStorage.getItem(key) === requestId) {
            globalThis.localStorage.removeItem(key);
          }
          pending.current = null;
          setPendingId(null);
          setLastQueueRefusal(requestId);
          await load().catch(() => {});
        }
        throw error;
      });
      if (current === generation.current) {
        accept(answer, requestId);
      }
      return answer;
    });
  return {
    browserSlot,
    preparation,
    cancellation,
    pendingId,
    lastQueueRefusal,
    canCancel: Boolean((pendingId ?? monitoredEditorId) && !ready),
    ready,
    needsRecovery: !ready && !activePreparation(preparation),
    prepare,
    prepareApplicationAliases: (review, editorOptions) =>
      prepare(review, review.change, {
        reviewKind: 'application-alias',
        observeSave: true,
        ...editorOptions,
      }),
    prepareWorkplace: (plan, observeSave) =>
      prepare(
        plan,
        { id: `${plan.source.identity.language}:workplace` },
        plan.operation === 'add'
          ? { operation: 'add', reviewKind: 'workplace' }
          : { recordId: plan.recordId, reviewKind: 'workplace', observeSave }
      ),
    prepareQueuedWorkplace: (item, { observeExisting, openEditor }) =>
      prepare(
        item,
        { id: `${item.language}:workplace` },
        {
          recordId: item.recordId,
          reviewKind: 'workplace',
          observeSave: true,
          observeExisting,
          openEditor,
          queued: true,
        }
      ),
    cancel: () =>
      run('cv-prepare-cancel', async () => {
        const requestId = pending.current ?? monitoredEditorId;
        if (!requestId) {
          throw new Error('jobs-cv-recovery');
        }
        const current = generation.current;
        const read = ++revision.current;
        permitted.current = false;
        setReady(false);
        cancelling.current = requestId;
        try {
          const answer = await api.vacancyCvPrepareCancel({
            browserSlot,
            requestId,
          });
          if (current === generation.current && read === revision.current) {
            accept(answer, requestId);
          }
          return answer;
        } finally {
          if (cancelling.current === requestId) {
            cancelling.current = null;
          }
        }
      }),
    reload: () => run('cv-prepare-status', () => load(pending.current)),
  };
};

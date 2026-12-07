import { useEffect } from 'react';
import { useWorkspaceJob } from './workspace-job-state.js';

/** Status polling observes the owned run; mounting never starts or resumes one. */
export const useApplicationBatch = ({
  api,
  values,
  options,
  session,
  suggestedSupported,
  suggestedSettings,
}) => {
  const slot = values.browserSlot;
  const state = useWorkspaceJob({
    api,
    slot,
    prefix: 'vacancyApplicationBatch',
    member: 'batch',
    fallback: 'jobs-application-batch-recovery',
  });
  const suggestions = useWorkspaceJob({
    api,
    slot,
    prefix: 'vacancyApplicationSuggested',
    member: 'suggested',
    enabled: suggestedSupported,
    fallback: 'jobs-application-batch-recovery',
  });
  const suggested = suggestions.receipt?.suggested;
  const suggestionHandoff =
    suggested?.phase === 'batch' ? suggested.requestId : null;
  useEffect(() => {
    if (suggestionHandoff) {
      void state.refresh().catch(() => {});
    }
  }, [slot, api, suggestionHandoff]);
  const batch = state.receipt?.batch;
  const identity = { browserSlot: slot, requestId: batch?.requestId };
  const newBatch = (draft) => ({
    ...options,
    ...draft,
    chatWatchWaiting:
      draft.processChats && draft.chatWatchWaiting ? true : undefined,
    browserSlot: slot,
    requestId: globalThis.crypto.randomUUID(),
    confirm: true,
    headless:
      values.mode === 'inherit' ? undefined : values.mode === 'headless',
  });
  return {
    ...state,
    slot,
    suggestedSupported,
    suggestedSettings,
    suggestions,
    refresh: () => Promise.all([state.refresh(), suggestions.refresh()]),
    start: ({ urls, source, ...draft }) =>
      state.execute('Start', {
        ...newBatch(draft),
        ...(source
          ? { discoveryRequestId: source.requestId }
          : { urls: urls.split(/\s+/u).filter(Boolean) }),
      }),
    startSuggested: ({ urls: _urls, source: _source, ...draft }) => {
      const { applicationSearchUrl, ...input } = newBatch(draft);
      if (applicationSearchUrl || !suggestedSettings) {
        return;
      }
      return suggestions.execute('Start', { ...input, ...suggestedSettings });
    },
    stopSuggested: () =>
      suggestions.execute('Stop', {
        browserSlot: slot,
        requestId: suggested.requestId,
      }),
    stop: () => state.execute('Stop', identity),
    skipChat: (chatReview) =>
      state.execute('ChatSkip', { ...identity, chatReview }),
    mode: (change) =>
      state.execute('Mode', {
        ...identity,
        ...change,
        revision: batch?.revision,
      }),
    follow: () => session.followBatch(state.receipt.application),
  };
};

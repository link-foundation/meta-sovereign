import { useWorkspaceJob } from './workspace-job-state.js';
import { vacancySearchInput } from './vacancy-search-input.js';

export const useVacancyDiscovery = ({ api, values }) => {
  const state = useWorkspaceJob({
    api,
    slot: values.browserSlot,
    prefix: 'vacancyDiscovery',
    member: 'discovery',
  });
  return {
    ...state,
    start: (bounds) =>
      state.execute('Start', {
        ...vacancySearchInput(
          bounds.latestResume ? { ...values, resume: '' } : values,
          0
        ),
        ...bounds,
        requestId: globalThis.crypto.randomUUID(),
        confirm: true,
      }),
    stop: () =>
      state.execute('Stop', {
        browserSlot: values.browserSlot,
        requestId: state.receipt?.discovery?.options.requestId,
      }),
  };
};

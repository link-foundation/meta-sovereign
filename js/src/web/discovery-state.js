import { useState } from 'react';
import { discoveryOptions } from '../jobs/discovery-data.js';
import { useWorkspaceJob } from './workspace-job-state.js';
import {
  vacancyReadRetention,
  vacancySearchInput,
} from './vacancy-search-input.js';

export const vacancyDiscoveryDefaults = Object.freeze({
  maxPages: 10,
  maxVacancies: 100,
  durationMs: 900000,
  refresh: false,
  latestResume: false,
  collectVacancies: true,
  salaryLadder: true,
});

export const useVacancyDiscovery = ({ api, values, retentionSupported }) => {
  const [bounds, setBounds] = useState(vacancyDiscoveryDefaults);
  const state = useWorkspaceJob({
    api,
    slot: values.browserSlot,
    prefix: 'vacancyDiscovery',
    member: 'discovery',
  });
  const suggested = suggestedSettings(values, bounds);
  return {
    ...state,
    bounds,
    setBounds,
    suggested,
    start: (bounds) =>
      state.execute('Start', {
        ...vacancySearchInput(
          bounds.latestResume ? { ...values, resume: '' } : values,
          0
        ),
        ...bounds,
        ...vacancyReadRetention(values, retentionSupported),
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

const suggestedSettings = (values, bounds) => {
  if (values.searchUrl) {
    return null;
  }
  const {
    query,
    area,
    salary,
    currency,
    order,
    remote,
    skipResponded,
    excludeText,
    resumeLanguage,
  } = vacancySearchInput(values, 0);
  const discoverySearch = {
    query,
    area,
    salary,
    currency,
    order,
    remote,
    skipResponded,
    excludeText,
    resumeLanguage,
  };
  try {
    discoveryOptions({
      ...bounds,
      ...discoverySearch,
      requestId: 'validate-suggested-discovery',
      browserSlot: values.browserSlot,
      latestResume: true,
    });
  } catch {
    return null;
  }
  return {
    discoverySearch,
    discoveryMaxPages: bounds.maxPages,
    discoveryMaxVacancies: bounds.maxVacancies,
    discoveryDurationMs: bounds.durationMs,
    discoveryRefresh: bounds.refresh,
    discoveryCollectVacancies: bounds.collectVacancies,
    discoverySalaryConfig: bounds.salaryConfig,
    discoverySalaryLadder: bounds.salaryLadder,
  };
};

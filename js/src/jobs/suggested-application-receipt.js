import { applicationBatchKey } from './application-batch-data.js';
import { jobsFailure } from './options.js';
import { vacancyChoiceSlot } from './vacancy-choice.js';

const suggestedPhases = [
  'discovering',
  'empty',
  'stopped',
  'failed',
  'batch',
  'interrupted',
];
const discoveryPhases = [
  'running',
  'completed',
  'stopped',
  'expired',
  'failed',
  'interrupted',
];
const refuse = () => {
  throw jobsFailure(
    'application-batch-unconfirmed',
    'Suggested application batch was not confirmed.'
  );
};
const validateDiscovery = (value) => {
  if (
    !value ||
    !discoveryPhases.includes(value.phase) ||
    !/^[a-zA-Z0-9_-]{1,100}$/u.test(value.resume ?? '') ||
    !Number.isInteger(value.eligible) ||
    value.eligible < 0 ||
    value.eligible > 1000
  ) {
    refuse();
  }
};

export const suggestedApplicationResult = (
  receipt,
  input,
  required = false
) => {
  if (
    receipt?.ok !== true ||
    receipt.mode !== 'hh-suggested-application-batch'
  ) {
    refuse();
  }
  const row = receipt.suggested;
  if (row === null && !required) {
    return receipt;
  }
  if (!row) {
    refuse();
  }
  const key = applicationBatchKey(row);
  if (
    key.browserSlot !== vacancyChoiceSlot(input) ||
    (input.requestId !== undefined && key.requestId !== input.requestId) ||
    !suggestedPhases.includes(row.phase) ||
    typeof row.active !== 'boolean' ||
    (row.code !== null && !/^jobs-[a-z0-9-]{1,70}$/u.test(row.code ?? ''))
  ) {
    refuse();
  }
  if (row.discovery !== null) {
    validateDiscovery(row.discovery);
  }
  return receipt;
};

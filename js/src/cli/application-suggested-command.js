import { discoveryBatchUrls } from '../jobs/application-batch-discovery.js';
import { suggestedApplicationOptions } from '../jobs/suggested-application-options.js';
import { encodeWire } from '../transport/lino.js';
import { applicationBatchCommand } from './application-batch-command.js';
import { foregroundVacancyDiscovery } from './discovery-command.js';
import { typedFlag } from './lino-args.js';

const discoverySearchFlags = {
  query: 'query',
  area: 'area',
  salary: 'salary',
  currency: 'currency',
  order: 'order',
  remote: 'remote',
  skipResponded: 'skip-responded',
  excludeText: 'exclude-text',
  resumeLanguage: 'resume-language',
};
export const suggestedDiscoveryFlags = [
  ...Object.values(discoverySearchFlags),
  'max-pages',
  'max-vacancies',
  'duration-ms',
  'refresh',
].map((name) => `discovery-${name}`);

export const suggestedApplicationDiscovery = (input, args) => {
  const number = (name) => typedFlag(args, name, 'number');
  const discoverySearch = Object.fromEntries(
    Object.entries(discoverySearchFlags).map(([field, flag]) => [
      field,
      args[`discovery-${flag}`],
    ])
  );
  return suggestedApplicationOptions({
    ...input,
    url: args.url,
    discoverySearch: {
      ...discoverySearch,
      salary: number('discovery-salary'),
      remote: typedFlag(args, 'discovery-remote', 'boolean'),
      skipResponded: typedFlag(args, 'discovery-skip-responded', 'boolean'),
    },
    discoveryMaxPages: number('discovery-max-pages'),
    discoveryMaxVacancies: number('discovery-max-vacancies'),
    discoveryDurationMs: number('discovery-duration-ms'),
    discoveryRefresh: typedFlag(args, 'discovery-refresh', 'boolean'),
  }).discovery;
};

/** Reuse the two independently acknowledged receipts under the same ID. */
export const suggestedApplicationCommand = async (
  service,
  input,
  discovery,
  log,
  readInput
) => {
  const controller = new AbortController();
  const interrupt = () => controller.abort();
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  let receipt;
  try {
    receipt = await foregroundVacancyDiscovery(
      service,
      discovery,
      (entry) => log(encodeWire(entry)),
      controller.signal
    );
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
  log(encodeWire(receipt));
  if (controller.signal.aborted) {
    return 130;
  }
  if (receipt.discovery?.phase !== 'completed') {
    return 1;
  }
  if (!discoveryBatchUrls(receipt.discovery).length) {
    return 0;
  }
  return applicationBatchCommand(
    service,
    { ...input, discoveryRequestId: discovery.requestId },
    log,
    !input.supervised && (input.testMode || input.confirmations?.length === 0)
      ? undefined
      : readInput
  );
};

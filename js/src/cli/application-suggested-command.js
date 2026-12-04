import { applicationBatchOptions } from '../jobs/application-batch-data.js';
import { discoveryBatchUrls } from '../jobs/application-batch-discovery.js';
import { discoveryOptions } from '../jobs/discovery-data.js';
import { encodeWire } from '../transport/lino.js';
import { applicationBatchCommand } from './application-batch-command.js';
import { foregroundVacancyDiscovery } from './discovery-command.js';

export const suggestedApplicationDiscovery = (input, args) => {
  if (input.applicationSearchUrl !== undefined || args.url !== undefined) {
    throw new Error(
      'The suggested vacancy batch uses its discovered search URL.'
    );
  }
  if (
    !input.coverLetter.trim() &&
    !Object.values(input.standardLetters ?? {}).some((letter) => letter.trim())
  ) {
    throw new Error('Choose a cover letter for the suggested vacancy batch.');
  }
  // Validate application options before any résumé or vacancy reads. The
  // discovery receipt supplies the actual URLs to the batch service.
  applicationBatchOptions({ ...input, urls: ['https://hh.ru/vacancy/1'] });
  const search = {
    requestId: input.requestId,
    browserSlot: input.browserSlot,
    headless: input.headless,
    latestResume: true,
    salaryConfig: input.salary,
    salaryLadder: input.salaryLadder,
    collectVacancies: input.collectVacancies,
    maxPages:
      args['discovery-max-pages'] === undefined
        ? undefined
        : Number(args['discovery-max-pages']),
    maxVacancies:
      args['discovery-max-vacancies'] === undefined
        ? undefined
        : Number(args['discovery-max-vacancies']),
  };
  discoveryOptions(search);
  return search;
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

import { applicationBatchOptions } from './application-batch-data.js';
import { discoveryOptions } from './discovery-data.js';
import { jobsFailure, jobsObject } from './options.js';

export const suggestedApplicationOptions = (input) => {
  if (
    input.applicationSearchUrl !== undefined ||
    input.url !== undefined ||
    input.urls !== undefined ||
    input.discoveryRequestId !== undefined
  ) {
    throw jobsFailure(
      'application-batch-input',
      'The suggested vacancy batch uses its discovered search URL.'
    );
  }
  // The actual vacancy URLs are read from the completed discovery receipt.
  const validated = applicationBatchOptions({
    ...input,
    urls: ['https://hh.ru/vacancy/1'],
  });
  const { review, requestId, browserSlot } = validated;
  if (
    !review.coverLetter.trim() &&
    !Object.values(review.standardLetters ?? {}).some((letter) => letter.trim())
  ) {
    throw jobsFailure(
      'application-batch-input',
      'Choose a cover letter for the suggested vacancy batch.'
    );
  }
  const search = jobsObject(
    input.discoverySearch === undefined ? {} : input.discoverySearch
  );
  if (search.url !== undefined || search.resume !== undefined) {
    throw jobsFailure(
      'application-batch-input',
      'The suggested vacancy batch uses the latest observed resume.'
    );
  }
  const discovery = {
    query: search.query,
    area: search.area,
    salary: search.salary,
    currency: search.currency,
    order: search.order,
    remote: search.remote,
    skipResponded: search.skipResponded,
    excludeText: search.excludeText,
    requestId,
    browserSlot,
    headless: input.headless,
    latestResume: true,
    resumeLanguage: search.resumeLanguage,
    salaryConfig: input.discoverySalaryConfig ?? input.salary,
    salaryLadder: input.discoverySalaryLadder ?? input.salaryLadder,
    collectVacancies: input.discoveryCollectVacancies ?? input.collectVacancies,
    durationMs: input.discoveryDurationMs,
    refresh: input.discoveryRefresh,
    maxPages: input.discoveryMaxPages,
    maxVacancies: input.discoveryMaxVacancies,
  };
  const pending = discoveryOptions(discovery);
  return {
    discovery,
    signature: JSON.stringify([
      pending,
      validated,
      input.salaryFloorRub === undefined,
    ]),
    batch: { ...input, requestId, browserSlot, discoveryRequestId: requestId },
  };
};

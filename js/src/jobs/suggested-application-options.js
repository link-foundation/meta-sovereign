import { applicationBatchOptions } from './application-batch-data.js';
import { discoveryOptions } from './discovery-data.js';
import { jobsFailure } from './options.js';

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
  const discovery = {
    requestId,
    browserSlot,
    headless: input.headless,
    latestResume: true,
    salaryConfig: input.salary,
    salaryLadder: input.salaryLadder,
    collectVacancies: input.collectVacancies,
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

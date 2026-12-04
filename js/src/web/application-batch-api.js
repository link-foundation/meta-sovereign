import { applicationBatchResult } from '../jobs/application-batch-data.js';
import { vacancyChoiceSlot } from '../jobs/vacancy-choice.js';
import { sameUnreadSkip } from '../automation/question-unread-polling-state.js';
import { suggestedApplicationResult } from '../jobs/suggested-application-receipt.js';

const statusPath = (operation, input) => {
  const { requestId } = input;
  const query = {
    browserSlot: vacancyChoiceSlot(input),
    ...(requestId === undefined ? {} : { requestId }),
  };
  return `/api/vacancies/${operation}-status?${new URLSearchParams(query)}`;
};

export const createApplicationBatchApi = ({ get, report }) => ({
  vacancyApplicationBatchStatus: async (input = {}) =>
    applicationBatchResult(
      await get(statusPath('application-batch', input)),
      input
    ),
  vacancyApplicationSuggestedStatus: async (input = {}) =>
    suggestedApplicationResult(
      await get(statusPath('application-suggested', input)),
      input
    ),
  ...Object.fromEntries(
    ['Start', 'Stop'].map((action) => [
      `vacancyApplicationSuggested${action}`,
      async (input) =>
        suggestedApplicationResult(
          await report(
            `/api/vacancies/application-suggested-${action.toLowerCase()}`,
            input,
            { network: true, read: false }
          ),
          input,
          action === 'Start'
        ),
    ])
  ),
  vacancyApplicationBatchChatSkip: async (input) => {
    const receipt = applicationBatchResult(
      await report('/api/vacancies/application-batch-chat-skip', input, {
        network: true,
        read: false,
      }),
      input
    );
    const worker = receipt.batch?.chatWorker;
    if (
      worker?.passId !== input.chatReview.id ||
      !sameUnreadSkip(worker?.lastSkip, input.chatReview)
    ) {
      throw Object.assign(new Error('Skip could not be confirmed.'), {
        code: 'jobs-application-chats-skip-changed',
      });
    }
    return receipt;
  },
  ...Object.fromEntries(
    ['start', 'stop', 'mode'].map((action) => [
      `vacancyApplicationBatch${action[0].toUpperCase()}${action.slice(1)}`,
      async (input) =>
        applicationBatchResult(
          await report(`/api/vacancies/application-batch-${action}`, input, {
            network: true,
            read: false,
          }),
          input
        ),
    ])
  ),
});

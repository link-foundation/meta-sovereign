import { confirmedCvTechnologyReview } from '../jobs/cv-technology-result.js';
import { bilingualRefreshAfter } from '../jobs/cv-watch-record.js';

export const createCvTechnologyApi = ({ get, report, local }) => ({
  vacancyCvTechnologyReview: async (input) =>
    confirmedCvTechnologyReview(
      await report('/api/vacancies/technology-review', input, {
        network: true,
        read: false,
      }),
      input
    ),
  vacancyCvTechnologyReviewReplan: async ({
    browserSlot,
    applicationExport,
  }) => {
    const answer = await confirmedCvTechnologyReview(
      await report(
        '/api/vacancies/technology-review-replan',
        { browserSlot, applicationExport },
        {
          network: true,
          read: false,
        }
      ),
      { browserSlot }
    );
    if (
      answer.review?.status !== 'draft' ||
      answer.review.applicationExport !== applicationExport
    ) {
      throw new Error('jobs-technology-unconfirmed');
    }
    return answer;
  },
  vacancyCvTechnologyReviewSave: async (input) =>
    confirmedCvTechnologyReview(
      await report('/api/vacancies/technology-review-save', input, {
        network: true,
        read: false,
      }),
      input
    ),
  vacancyCvTechnologyReviewEvidence: async ({ browserSlot, fingerprint }) => {
    const query = new URLSearchParams({ browserSlot, fingerprint });
    const result = await get(
      `/api/vacancies/technology-review-evidence?${query}`
    );
    if (
      result?.fingerprint !== fingerprint ||
      !['current', 'stale', 'superseded'].includes(result.state)
    ) {
      throw new Error('jobs-technology-unconfirmed');
    }
    return result.state;
  },
  vacancyCvTechnologyReviewStored: async ({ browserSlot }) => {
    const value = await get(
      `/api/vacancies/technology-review-stored?${new URLSearchParams({ browserSlot })}`
    );
    if (value) {
      return confirmedCvTechnologyReview(value, { browserSlot });
    }
    const store = await local();
    const row = await store.get(`jobs-cv-technology-review:${browserSlot}`);
    const { review } = await confirmedCvTechnologyReview(
      { review: row?.review ?? null },
      { browserSlot }
    );
    const refreshAfter =
      review &&
      (await bilingualRefreshAfter(store, browserSlot, review.sources));
    return { review, ...(refreshAfter && { refreshAfter }) };
  },
});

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
    fingerprint,
  }) => {
    const answer = await confirmedCvTechnologyReview(
      await report(
        '/api/vacancies/technology-review-replan',
        {
          browserSlot,
          ...(applicationExport ? { applicationExport } : { fingerprint }),
        },
        {
          network: true,
          read: false,
        }
      ),
      { browserSlot }
    );
    const review = answer.review;
    const matches = applicationExport
      ? review?.status === 'draft' &&
        review.applicationExport === applicationExport
      : review &&
        !review.application &&
        !review.applicationExport &&
        (review.fingerprint === fingerprint ||
          (review.status === 'draft' && review.replannedFrom === fingerprint));
    if (!matches) {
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
      !['current', 'stale', 'superseded'].includes(result.state) ||
      (result.refreshAfter !== undefined &&
        (result.state !== 'stale' ||
          typeof result.refreshAfter !== 'string' ||
          !Number.isFinite(Date.parse(result.refreshAfter))))
    ) {
      throw new Error('jobs-technology-unconfirmed');
    }
    return result;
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

import {
  cvPrepareOptions,
  cvPrepareResult,
  cvPrepareReply,
  cvPrepareIdentity,
  cvPreparationActive,
} from '../jobs/cv-prepare-record.js';
import { modelFingerprint } from '../automation/answer-model-context.js';

const matchesAbout = (change, { hash, language }) =>
  change?.id === `${language}:about` &&
  change.field === 'about' &&
  change.hash === hash &&
  change.language === language &&
  [change.before, change.after].every(
    (text) => typeof text === 'string' && text.length <= 24000
  ) &&
  change.before !== change.after;

const confirmedAliasReview = async (result, input, aliases) => {
  if (result?.review === null) {
    return result;
  }
  const { fingerprint, ...review } = result?.review ?? {};
  const { change } = review;
  if (
    !Object.entries(input).every(([key, value]) => review[key] === value) ||
    review.catalogRevision !== aliases.catalogRevision ||
    JSON.stringify(review.resume) !== JSON.stringify(aliases.resume) ||
    !matchesAbout(change, aliases.resume) ||
    fingerprint !== (await modelFingerprint(review))
  ) {
    throw new Error(result?.code ?? 'jobs-cv-state');
  }
  return { review: result.review };
};

export const createCvPrepareApi = ({ get, report, local }) => ({
  vacancyApplicationAliasReview: async (input, aliases) =>
    confirmedAliasReview(
      await get(
        `/api/vacancies/application-alias-review?${new URLSearchParams(input)}`
      ),
      input,
      aliases
    ),
  vacancyCvPrepare: async (input) => {
    cvPrepareOptions(input);
    const raw = await report('/api/vacancies/cv-prepare', input, {
      network: true,
      read: false,
    });
    const answer = cvPrepareReply(raw, input);
    if (!answer.preparation || answer.preparation.state === 'cancelled') {
      throw new Error('jobs-cv-state');
    }
    return answer;
  },
  vacancyCvPrepareCancel: async (input) => {
    const identity = cvPrepareIdentity(input);
    const raw = await report('/api/vacancies/cv-prepare-cancel', identity, {
      network: true,
      read: false,
    });
    const answer = cvPrepareReply(raw, identity);
    if (!answer.preparation) {
      throw new Error('jobs-cv-state');
    }
    return answer;
  },
  vacancyCvPrepareStatus: async (input) => {
    const raw = await get(
      `/api/vacancies/cv-prepare-status?${new URLSearchParams(input)}`
    );
    if (raw) {
      return cvPrepareReply(raw, input);
    }
    const store = await local();
    const requestId =
      input.requestId ??
      (await store.get(`jobs-cv-prepare-latest:${input.browserSlot}`))
        ?.requestId;
    const row = requestId
      ? await store.get(`jobs-cv-prepare:${requestId}`)
      : null;
    const answer = cvPrepareResult(row ?? null, input);
    if (cvPreparationActive(answer.preparation?.state)) {
      answer.preparation = {
        ...answer.preparation,
        state: 'interrupted',
        code: 'jobs-cv-interrupted',
      };
    }
    return answer;
  },
});

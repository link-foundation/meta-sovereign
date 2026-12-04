import {
  confirmedCvWorkplacePlan,
  cvWorkplaceSourceShape,
  cvWorkplaceFail,
} from '../jobs/cv-workplace-plan.js';
import { cvWorkplaceMembership } from '../jobs/cv-workplace-membership.js';
import { storedCvWorkplacePlan } from '../jobs/cv-workplace-plan-storage.js';
import { cvPrepareReply } from '../jobs/cv-prepare-record.js';

const query = (input) =>
  new URLSearchParams(
    Object.entries(input).filter(([, value]) => value !== undefined)
  );
const dictionaryReply = (answer) => {
  for (const kind of ['areas', 'industries']) {
    for (const language of ['ru', 'en']) {
      const entries = answer?.[kind]?.[language];
      const idPattern =
        kind === 'areas' ? /^\d{1,12}$/u : /^\d{1,12}\.\d{1,12}$/u;
      if (
        !Array.isArray(entries) ||
        !entries.length ||
        entries.length > 20000 ||
        new Set(entries.map((entry) => entry?.id)).size !== entries.length ||
        entries.some(
          (entry) =>
            typeof entry?.id !== 'string' ||
            !idPattern.test(entry.id) ||
            typeof entry.name !== 'string' ||
            !entry.name.trim() ||
            entry.name.length > 500 ||
            typeof entry.parent !== 'string' ||
            entry.parent.length > 500
        )
      ) {
        cvWorkplaceFail('dictionary');
      }
    }
  }
  return answer;
};
const sourceReply = (answer, input) => {
  cvWorkplaceSourceShape(answer?.source, input.operation);
  const { source, jobs } = answer;
  for (const field of ['exportId', 'hash', 'browserSlot']) {
    if (input[field] !== undefined && input[field] !== source.identity[field]) {
      cvWorkplaceFail('conflict');
    }
  }
  if (input.operation === 'add') {
    if (!Array.isArray(jobs) || jobs.length) {
      cvWorkplaceFail();
    }
    return answer;
  }
  if (
    source.jobIndex !== (input.jobIndex ?? 0) ||
    !Array.isArray(jobs) ||
    jobs.length > 200 ||
    !jobs.length ||
    jobs.some(
      (job, index) =>
        job.index !== index ||
        ['company', 'position'].some(
          (field) =>
            typeof job[field] !== 'string' ||
            !job[field] ||
            job[field].length > 500
        )
    ) ||
    jobs[source.jobIndex]?.company !== source.job.company ||
    jobs[source.jobIndex]?.position !== source.job.position
  ) {
    cvWorkplaceFail();
  }
  return answer;
};
const membershipReply = (answer, input) => {
  const value = answer?.membership;
  cvWorkplaceSourceShape(value?.source);
  if (
    value.recordId !== input.recordId ||
    value.source.jobIndex !== input.jobIndex ||
    ['browserSlot', 'hash', 'exportId'].some(
      (key) => value.source.identity[key] !== input[key]
    ) ||
    !Number.isFinite(Date.parse(value.observedAt))
  ) {
    cvWorkplaceFail('conflict');
  }
  const expected = cvWorkplaceMembership(
    value.resumes,
    value.source.identity.hash
  );
  if (JSON.stringify(expected.before) !== JSON.stringify(value.resumes)) {
    cvWorkplaceFail();
  }
  return answer;
};
const queueItem = (item) => {
  if (
    !/^[a-f\d]{64}$/u.test(item?.fingerprint ?? '') ||
    !/^\d{1,100}$/u.test(item?.recordId ?? '') ||
    !['en', 'ru'].includes(item.language) ||
    typeof item.company !== 'string' ||
    typeof item.position !== 'string' ||
    (item.counterpartFingerprint !== undefined &&
      !/^[a-f\d]{64}$/u.test(item.counterpartFingerprint)) ||
    !Number.isFinite(Date.parse(item.queuedAt)) ||
    !['pending', 'saved', 'withdrawn'].includes(item.status) ||
    (item.status === 'saved' &&
      (item.attemptState !== 'saved' ||
        !Number.isFinite(Date.parse(item.savedAt)))) ||
    (item.status === 'withdrawn' &&
      !Number.isFinite(Date.parse(item.withdrawnAt)))
  ) {
    cvWorkplaceFail();
  }
  return item;
};
const queueWithdrawalReply = (answer, fingerprint) => {
  if (!Array.isArray(answer?.items) || ![1, 2].includes(answer.items.length)) {
    cvWorkplaceFail();
  }
  const items = answer.items.map(queueItem);
  const selected = items.find((item) => item.fingerprint === fingerprint);
  const counterpart = items.find((item) => item !== selected);
  if (
    selected?.status !== 'withdrawn' ||
    selected.counterpartFingerprint !== counterpart?.fingerprint ||
    (counterpart &&
      (counterpart.counterpartFingerprint !== selected.fingerprint ||
        counterpart.status === 'pending'))
  ) {
    cvWorkplaceFail('conflict');
  }
  return { items };
};
export const createCvWorkplaceApi = ({ get, report, local }) => ({
  vacancyCvWorkplaceQueue: async (input) => {
    const answer = await get(
      `/api/vacancies/cv-workplace-queue?${query(input)}`
    );
    if (!Array.isArray(answer?.items)) {
      cvWorkplaceFail();
    }
    return { items: answer.items.map(queueItem) };
  },
  vacancyCvWorkplaceQueueAdd: async (input) => {
    const answer = await report(
      '/api/vacancies/cv-workplace-queue-add',
      input,
      {
        network: true,
        read: false,
      }
    );
    if (input.counterpartFingerprint !== undefined) {
      if (!Array.isArray(answer?.items) || answer.items.length !== 2) {
        cvWorkplaceFail();
      }
      const [english, russian] = answer.items.map(queueItem);
      if (
        english.language !== 'en' ||
        russian.language !== 'ru' ||
        english.counterpartFingerprint !== russian.fingerprint ||
        russian.counterpartFingerprint !== english.fingerprint ||
        ![english.fingerprint, russian.fingerprint].includes(
          input.fingerprint
        ) ||
        ![english.fingerprint, russian.fingerprint].includes(
          input.counterpartFingerprint
        )
      ) {
        cvWorkplaceFail('conflict');
      }
      return { items: [english, russian] };
    }
    const item = queueItem(answer?.item);
    if (item.fingerprint !== input.fingerprint) {
      cvWorkplaceFail('conflict');
    }
    return { item };
  },
  vacancyCvWorkplaceQueueWithdraw: async (input) => {
    const answer = await report(
      '/api/vacancies/cv-workplace-queue-withdraw',
      input,
      {
        network: true,
        read: false,
      }
    );
    return queueWithdrawalReply(answer, input.fingerprint);
  },
  vacancyCvWorkplaceQueuePrepare: async (input) => {
    const {
      browserSlot,
      fingerprint,
      requestId,
      next,
      observeExisting,
      openEditor,
    } = input;
    const raw = await report(
      '/api/vacancies/cv-workplace-queue-prepare',
      {
        browserSlot,
        fingerprint,
        requestId,
        ...(next && { next: true }),
        ...(observeExisting && { observeExisting: true }),
        ...(openEditor && { openEditor: true }),
      },
      { network: true, read: false }
    );
    const answer = cvPrepareReply(raw, {
      ...input,
      observeExisting: Boolean(observeExisting),
      openEditor: Boolean(openEditor),
    });
    if (!answer.preparation) {
      cvWorkplaceFail();
    }
    return answer;
  },
  vacancyCvWorkplaceMembership: async (input) =>
    membershipReply(
      await report('/api/vacancies/cv-workplace-membership', input, {
        network: true,
        read: false,
      }),
      input
    ),
  vacancyCvWorkplaceSource: async (input) =>
    sourceReply(
      await get(`/api/vacancies/cv-workplace-source?${query(input)}`),
      input
    ),
  vacancyCvWorkplaceDictionaries: async () =>
    dictionaryReply(
      await report(
        '/api/vacancies/cv-workplace-dictionaries',
        {},
        { network: true, read: false }
      )
    ),
  vacancyCvWorkplacePlan: async (input) => {
    const answer = await report('/api/vacancies/cv-workplace-plan', input, {
      network: true,
      quiet: Boolean(input.experience),
    });
    if (input.experience && answer?.code?.startsWith('jobs-cv-')) {
      cvWorkplaceFail(answer.code.slice('jobs-cv-'.length));
    }
    return confirmedCvWorkplacePlan(answer, input);
  },
  vacancyCvWorkplaceReview: async (input) =>
    confirmedCvWorkplacePlan(
      await report('/api/vacancies/cv-workplace-review', input, {
        network: true,
        read: false,
      }),
      { ...input, reviewing: true }
    ),
  vacancyCvWorkplacePlanStored: async (input) => {
    const answer = await get(
      `/api/vacancies/cv-workplace-plan-stored?${query(input)}`
    );
    return answer === null
      ? storedCvWorkplacePlan(await local(), input)
      : confirmedCvWorkplacePlan(answer, input);
  },
});

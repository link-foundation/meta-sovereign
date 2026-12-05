import { planFormAnswers } from './answer-plan.js';
import { inspectCurrentFormSession } from './inspection.js';
import { formFailure as failure } from './options.js';
import {
  captureReviewTargets,
  reviewSnapshotKey,
  writableReviewField,
  writeReviewTarget,
} from './review-targets.js';
import { selectedReviewFields, applyReviewedFields } from './review-apply.js';
import { withRadioReview } from './review-radio.js';
import { expandableReviewField } from './review-custom.js';
import { attachReviewedResume } from './review-upload.js';
import { resumeUploadField } from './resume-upload.js';
import { discloseReviewedOptions } from './review-disclosure.js';
import { availableReviewResume } from './private-resume.js';
import { createDraftRestorer } from './review-restore.js';
import { automaticReviewFields } from './automatic-prefill.js';
import { finalPeriodOverride } from '../automation/question-final-period.js';

const answerKey = (plan) =>
  JSON.stringify(plan.fields.map((field) => field.answer));
const requireCurrentAnswers = (current, reviewed) => {
  if (
    current.planning.assignment?.revision !==
      reviewed.planning.assignment?.revision ||
    JSON.stringify(current.planning.vacancy) !==
      JSON.stringify(reviewed.planning.vacancy) ||
    answerKey(current) !== answerKey(reviewed)
  ) {
    throw failure(
      'form-answers-changed',
      'The answer context changed. Review a new plan.'
    );
  }
};
const planOptions = (input) => ({
  ...finalPeriodOverride(input),
  profileId: input.profileId ?? '',
  approximate: input.approximate !== false,
  matching: input.matching,
  modelDraft: input.modelDraft === true,
  salary: input.salary,
  vacancy: input.vacancy,
  source: input.source,
  chat: input.chat,
});

const requireAnswerForm = (inspection, validate) => {
  if (inspection.challenge?.active) {
    throw failure('form-captcha', 'Solve verification in the review browser.');
  }
  validate?.(inspection);
};

const reviewedField = (field, assignment) => ({
  ...field,
  answer: {
    ...field.answer,
    applySupported: writableReviewField(field),
    inspectOptionsSupported: expandableReviewField(field),
    uploadSupported:
      assignment?.state !== 'needs-repository' && resumeUploadField(field),
  },
});

export const createReviewedPrefill = ({
  store,
  now = () => Date.now(),
  inspect = inspectCurrentFormSession,
  capture = captureReviewTargets,
  write = writeReviewTarget,
  modelRunner,
  readVacancy,
} = {}) => {
  const clear = async (record) => {
    const state = record.reviewPlan;
    record.reviewPlan = null;
    await state?.targets.dispose();
  };
  const plan = async (record, input, check, validate) => {
    const options = planOptions(input);
    if (
      input.modelDraft !== undefined &&
      typeof input.modelDraft !== 'boolean'
    ) {
      throw failure(
        'answer-model-config',
        'Model draft opt-in must be a boolean.'
      );
    }
    await clear(record);
    let snapshot;
    const inspection = await inspect(record.browser, {
      check,
      onSnapshot: (value) => {
        snapshot = value;
      },
    });
    requireAnswerForm(inspection, validate);
    const proposed = withRadioReview(
      await planFormAnswers(
        store,
        { inspection, ...options },
        {
          runner: modelRunner,
          readVacancy,
          signal: record.operationAbort?.signal,
        }
      )
    );
    const allowPrivate = !input.file && proposed.fields.some(resumeUploadField);
    const resume = await availableReviewResume(store, allowPrivate);
    check();
    const targets = await capture(snapshot, proposed.fields, {
      trace: record.browser.trace,
    });
    try {
      await targets.check();
      const current = await inspect(record.browser, { check });
      if (reviewSnapshotKey(inspection) !== reviewSnapshotKey(current)) {
        throw failure(
          'form-changed',
          'The form changed during planning. Plan its current page again.'
        );
      }
      const createdAt = now();
      const state = {
        id: globalThis.crypto.randomUUID(),
        inspection,
        proposed,
        resume,
        targets,
        options,
        createdAt,
        expiresAt: createdAt + 600000,
      };
      record.reviewPlan = state;
      return {
        ...proposed,
        fields: proposed.fields.map((field) =>
          reviewedField(field, proposed.planning.assignment)
        ),
        reviewPlan: {
          id: state.id,
          sessionId: record.id,
          expiresAt: new Date(state.expiresAt).toISOString(),
          maxSelected: 25,
          resume,
        },
      };
    } catch (error) {
      await targets.dispose();
      throw error;
    }
  };
  const apply = async (record, input, check, select = selectedReviewFields) => {
    if (record.lastApplication?.planId === input.planId) {
      return record.lastApplication;
    }
    const state = record.reviewPlan;
    if (!state || state.id !== input.planId || state.expiresAt <= now()) {
      throw failure(
        'form-plan-expired',
        'Plan the current page again before applying answers.'
      );
    }
    const fields = select(state.proposed, input);
    record.reviewPlan = null;
    const fresh = () => inspect(record.browser, { check });
    const guard = async () => {
      const current = withRadioReview(
        await planFormAnswers(
          store,
          {
            inspection: state.inspection,
            ...state.options,
          },
          { frozen: state.proposed, signal: record.operationAbort?.signal }
        )
      );
      requireCurrentAnswers(current, state.proposed);
    };
    try {
      return await applyReviewedFields({
        record,
        state,
        fields,
        fresh,
        guard,
        write,
        check,
      });
    } finally {
      await state.targets.dispose();
    }
  };
  return {
    inspect,
    plan,
    apply,
    restore: createDraftRestorer({ inspect, capture, write, clear, now }),
    applyEmpty: (record, input, check) =>
      apply(record, input, check, automaticReviewFields),
    clear,
    attach: (record, input, check) =>
      attachReviewedResume({ record, input, check, inspect, now, store }),
    disclose: (record, input, check) =>
      discloseReviewedOptions({ record, input, check, inspect, now }),
  };
};

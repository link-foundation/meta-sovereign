import {
  assignmentVacancy,
  assignmentVacancyUrl,
  assignmentText,
} from '../assignments/validation.js';
import { readAssignmentVacancyDocument } from '../assignments/vacancy-reader.js';
import { readLoadedVacancy } from '../assignments/vacancy-loading.js';
import { vacancySnapshot } from '../assignments/vacancy.js';
import { rememberRunVacancy } from '../assignments/vacancy-run-context.js';
import { observeVacancyApplication } from '../assignments/vacancy-application.js';
import { proposalMatches } from '../forms/review-apply.js';
import { reviewSnapshotKey } from '../forms/review-targets.js';
import { rememberApplicationLocation } from './application-location.js';
import { rememberApplicationPopup } from './application-popup.js';
import { watchApplicationOwnerAnswers } from './application-owner-answers.js';
import { observeVacancySkip } from './vacancy-skip-service.js';
import {
  applicationPreservationPolicy,
  applyApplicationRunPolicy,
} from './application-run-modes.js';
import { observeApplicationResume } from './application-resume-preference.js';
import { applicationResumeInsights } from './application-resume-comparison.js';
import {
  applicationLetterRequested,
  applicationLetterStatus,
  applicationAttachmentStatus,
} from './application-letters.js';
import {
  applicationFailure as fail,
  applicationPageKey,
  applicationState,
  applicationView,
} from './application-options.js';

export const nativeApplicationFields = (report, page) =>
  report.fields.filter(
    (field) =>
      field.frame === 'frame-1' && page.fieldIndices.includes(field.index)
  );
export const approvedExactApplicationAnswer = (field) =>
  field.answer.source === 'exact' && field.answer.reuseRequiresReview === false;
const exactField = (field) =>
  !field.disabled &&
  !field.readOnly &&
  approvedExactApplicationAnswer(field) &&
  field.answer.complete &&
  !field.answer.effects?.length &&
  !field.answer.missing?.length &&
  Boolean(field.answer.proposal) &&
  proposalMatches(field, field.answer.proposal);
const checkPolicy = (record, allowHeld) => {
  if (
    !allowHeld &&
    (record.paused || (record.noQuestionnaires && record.page.questions))
  ) {
    throw fail('state');
  }
};
const captureError = (page, capture) =>
  capture === 'generic-error'
    ? page.error !== 'generic-error'
    : capture === 'daily-limit' && page.dailyLimit
      ? false
      : page.error;
const invalidNativeRead = (page, action, capture) =>
  !page.bound ||
  page.challenge ||
  (page.dailyLimit && capture !== 'daily-limit') ||
  page.external ||
  page.resumeNotVisible ||
  page.vacancyUnavailable ||
  page.delivered ||
  captureError(page, capture) ||
  !page[action] ||
  (!capture && page[action].disabled);

const recruiterDraftReview = (service, record, signal) => {
  if (record.paused || record.noQuestionnaires || record.hold) {
    return undefined;
  }
  const check = applicationPreservationPolicy(service, record, signal);
  const { profileId, salary } = record.options;
  const vacancy = record.vacancy;
  return {
    attempted: (record.recruiterDraftAttempts ??= new Set()),
    owner: `application-recruiter:${record.requestId}`,
    autoSendExactAnswers: record.options.autoSendExactAnswers === true,
    autoReuseAnswers: record.options.autoReuseAnswers === true,
    input: {
      profileId,
      salary,
      ...(vacancy &&
        vacancy.url === record.url && {
          vacancy: {
            pay: vacancy.salary ?? '',
            description: vacancy.description?.slice(0, 6000),
          },
        }),
    },
    check: () => {
      check();
      if (record.noQuestionnaires || record.hold || record.closing) {
        throw fail('mode-changed');
      }
    },
  };
};

const recruiterDismissal = (service, record, signal) => {
  if (
    record.paused ||
    record.hold ||
    record.closing ||
    record.recruiterReply === 'unknown' ||
    (record.options.supervised && !record.noQuestionnaires)
  ) {
    return undefined;
  }
  const check = applicationPreservationPolicy(service, record, signal);
  const mode = service.modes.version(record.browserSlot);
  return {
    defer: record.noQuestionnaires,
    now: service.now,
    mode,
    quiet:
      record.recruiterQuiet?.mode === mode ? record.recruiterQuiet : undefined,
    check: () => {
      check();
      if (record.hold || record.closing) {
        throw fail('mode-changed');
      }
    },
  };
};

const maySkipRecruiterPanel = (record) =>
  record.active &&
  !record.paused &&
  !record.noQuestionnaires &&
  !record.options.testMode &&
  !record.closing &&
  !record.hold &&
  record.recruiterReply !== 'unknown' &&
  record.delivery === 'provider-confirmed';
export const exactApplicationPlan = (record) => {
  const { report, page, options } = record;
  if (
    !report ||
    !page.scope ||
    report.coverage !== 'inspected' ||
    report.navigation.nextPage ||
    report.navigation.limited ||
    report.omissions?.length ||
    report.fields.some((field) => field.frame !== 'frame-1')
  ) {
    return false;
  }
  const fields = nativeApplicationFields(report, page);
  if (
    fields.length !== page.fieldIndices.length ||
    (page.questions && !fields.length)
  ) {
    return false;
  }
  return fields.every((field) =>
    field.index === page.letter?.index
      ? !applicationLetterRequested(options) || record.letter === 'verified'
      : exactField(field)
  );
};

/** Shared exact-answer planning stays read-only; native submission is separate. */
export class ApplicationReview {
  constructor(service) {
    this.service = service;
  }
  async vacancy(record, signal) {
    const raw = await readLoadedVacancy(
      record.browser,
      readAssignmentVacancyDocument,
      { url: record.url, signal, trace: this.service.trace }
    );
    signal.throwIfAborted();
    if (
      raw.challenge ||
      assignmentVacancyUrl(raw.url) !== record.url ||
      !raw.title ||
      !raw.description ||
      raw.skills === null
    ) {
      throw fail('vacancy');
    }
    const vacancy = {
      ...assignmentVacancy(raw),
      salary:
        raw.salary === null
          ? null
          : assignmentText(raw.salary ?? '', 1000, 'vacancy salary', true),
      url: record.url,
    };
    const snapshot = {
      ...raw,
      ...vacancy,
      capturedAt: new Date().toISOString(),
    };
    if (vacancy.salary !== null || record.options.collectVacancies === false) {
      if (record.options.collectVacancies === false) {
        rememberRunVacancy(this.service.store, this.service, snapshot);
      } else if (!record.options.testMode) {
        await vacancySnapshot(
          this.service.store,
          async () => snapshot,
          record.url,
          true,
          signal
        );
      }
    }
    Object.assign(
      record,
      await applicationResumeInsights(this.service, record, snapshot, signal)
    );
    signal.throwIfAborted();
    record.vacancy = vacancy;
    this.service.trace({
      event: 'application-vacancy-context',
      popup: record.page.scope,
      preview: record.options.testMode,
      salaryReadable: vacancy.salary !== null,
      salaryAdvertised: Boolean(vacancy.salary),
    });
  }
  async plan(record, signal) {
    const { filling } = this.service;
    try {
      record.report = await filling.plan(
        record,
        {
          approximate: false,
          modelDraft: false,
          vacancy: record.vacancy,
          source: 'hh',
          chat: record.url,
          profileId: record.options.profileId,
          salary: record.options.salary,
        },
        () => signal.throwIfAborted()
      );
      record.exact = exactApplicationPlan(record);
      this.service.trace({
        event: 'application-answer-approval',
        namedProfile: Boolean(record.options.profileId),
        salaryCurrencies: record.options.salary?.currencies.length ?? 0,
        exact: record.exact,
        reviewRequired: record.report.fields.filter(
          (field) =>
            field.answer.source === 'exact' &&
            !approvedExactApplicationAnswer(field)
        ).length,
      });
    } catch (error) {
      if (error.code !== 'form-captcha') {
        throw error;
      }
      record.state = record.page.dailyLimit ? 'daily-limit' : 'verification';
      record.code = error.code;
    }
  }
  async cachedVacancy(record, signal) {
    if (
      record.options.testMode ||
      record.options.collectVacancies === false ||
      record.vacancy.salary === null
    ) {
      return;
    }
    const cached = await vacancySnapshot(
      this.service.store,
      async () => ({
        ...record.vacancy,
        salary: record.vacancy.salary ?? '',
        capturedAt: new Date().toISOString(),
      }),
      record.url,
      false,
      signal
    );
    const updated = {
      ...assignmentVacancy(cached),
      salary: cached.salary,
      url: record.url,
    };
    if (
      (record.resumeComparison || record.resumeAliases) &&
      JSON.stringify(record.vacancy) !== JSON.stringify(updated)
    ) {
      record.resumeComparison = null;
      record.resumeAliases = null;
    }
    record.vacancy = updated;
  }
  async observeRecruiterPanel(record, page, signal, skip) {
    if (record.delivery !== 'provider-confirmed' || record.options.testMode) {
      return false;
    }
    let status = record.recruiterChat;
    let reply = record.recruiterReply;
    let dismissed =
      record.recruiterDismissalVerified ?? record.recruiterDismissal;
    let target;
    let quiet;
    if (page.recruiterPanelOpen === true) {
      signal.throwIfAborted();
      const dismissal = skip
        ? undefined
        : recruiterDismissal(this.service, record, signal);
      const result = await this.service
        .readRecruiterPanel(record.browser, record.url, {
          store: this.service.store,
          previous: record.recruiterCapture,
          profileId: record.options.profileId,
          ...(skip
            ? { skip }
            : {
                review: recruiterDraftReview(this.service, record, signal),
                dismissal,
              }),
          offerSkip: maySkipRecruiterPanel(record),
          signal,
          trace: this.service.trace,
        })
        .catch(() => null);
      signal.throwIfAborted();
      if (result?.capture) {
        record.recruiterCapture = result.capture;
      }
      status = result?.dismissed
        ? null
        : result?.matched
          ? 'open'
          : 'unverified';
      reply = result?.reply ?? reply;
      dismissed = result?.dismissed ?? (result?.matched ? null : dismissed);
      if (result?.dismissed) {
        record.recruiterDismissalVerified = result.dismissed;
      }
      if (dismissal && status === 'open' && result.quiet) {
        quiet = { ...result.quiet, mode: dismissal.mode };
      }
      if (status === 'open' && result.skipCapture) {
        target =
          record.recruiterSkip?.capture === result.skipCapture
            ? record.recruiterSkip
            : {
                capture: result.skipCapture,
                token: globalThis.crypto.randomUUID(),
              };
      }
    } else if (status) {
      status = page.recruiterPanelOpen === false ? null : 'unverified';
    }
    record.recruiterQuiet = quiet;
    if (
      status === record.recruiterChat &&
      reply === record.recruiterReply &&
      dismissed === record.recruiterDismissal &&
      target === record.recruiterSkip
    ) {
      return false;
    }
    record.recruiterChat = status;
    record.recruiterReply = reply;
    record.recruiterDismissal = dismissed;
    record.recruiterSkip = target;
    this.service.trace({ event: 'application-recruiter-panel', state: status });
    return true;
  }
  async skipRecruiterPanel(record, input, signal) {
    if (
      input.confirm !== true ||
      (input.automatic !== undefined && input.automatic !== false)
    ) {
      throw fail('confirmation');
    }
    const target = record.recruiterSkip;
    if (!target || input.recruiterSkipTarget !== target.token) {
      throw fail('changed');
    }
    const policy = applicationPreservationPolicy(this.service, record, signal);
    const batch = this.service.batch.runtime;
    const batchSignal =
      batch?.record.options.requestId === record.requestId &&
      batch.record.options.browserSlot === record.browserSlot
        ? batch.controller.signal
        : undefined;
    const check = () => {
      policy();
      batchSignal?.throwIfAborted();
      if (!maySkipRecruiterPanel(record) || record.recruiterChat !== 'open') {
        throw fail('mode-changed');
      }
    };
    check();
    const page = await this.service.attachment.readPage(record);
    check();
    const changed = await this.observeRecruiterPanel(record, page, signal, {
      capture: target.capture,
      check,
    });
    const verified = record.recruiterDismissalVerified === 'skipped';
    if (changed) {
      await this.service.save(record);
    }
    if (!verified) {
      throw fail('changed');
    }
    return applicationView(record);
  }
  async inspect(record, signal) {
    const { filling, attachment } = this.service;
    signal.throwIfAborted();
    await filling.clear(record);
    record.continuation = null;
    record.page = await attachment.readPage(record);
    record.state = applicationState(record.page);
    if (
      record.returnedToSearch &&
      (record.page.returnSafe ||
        (record.page.attachmentSearch && record.page.recruiterPanelOpen)) &&
      record.state === 'unavailable'
    ) {
      // The search may filter out the vacancy. Its separately saved receipt still holds.
      record.state = 'delivered';
    }
    this.service.holds.observe(record);
    await this.service.limits.observe(record);
    await this.service.pacing.observe(record, signal);
    record.report = null;
    record.exact = false;
    record.code = null;
    record.letterResume = null;
    record.letter = applicationLetterStatus(record);
    await this.prepare(record, signal);
    this.service.attention.observe(record, record.page, record.state);
    this.service.holds.observe(record, record.page, record.state);
    observeApplicationResume(record);
    rememberApplicationLocation(record);
    this.policy(record);
    await this.observeRecruiterPanel(record, record.page, signal);
    if (
      !record.options.testMode &&
      ['offered', 'draft', 'ready', 'owner-conflict'].includes(
        applicationAttachmentStatus(record)
      )
    ) {
      record.attachmentObserved = true;
    }
    rememberApplicationPopup(record);
    record.guard = {
      page: applicationPageKey(record.page),
      report: record.report
        ? reviewSnapshotKey(record.reviewPlan.inspection)
        : null,
    };
    await this.service.save(record);
    await observeVacancyApplication(
      this.service.store,
      record,
      this.service.now
    );
    await observeVacancySkip(
      this.service.store,
      record,
      this.service.now,
      this.service.skipContext
    );
    await this.service.context.recover(record, signal);
    await watchApplicationOwnerAnswers(this.service, record);
    return applicationView(record);
  }
  async prepare(record, signal) {
    if (
      record.state === 'ready' ||
      (record.state === 'review' &&
        !record.vacancy &&
        record.page.url === record.url)
    ) {
      await this.vacancy(record, signal);
    }
    if (
      (record.state === 'review' ||
        record.state === 'daily-limit' ||
        record.page.error === 'generic-error') &&
      record.page.scope
    ) {
      if (record.vacancy) {
        await this.cachedVacancy(record, signal);
      }
      await this.plan(record, signal);
    }
  }
  policy(record) {
    if (record.state === 'delivered') {
      record.delivery = 'provider-confirmed';
    } else if (
      record.state === 'review' &&
      !record.attempted.submit &&
      record.limitRejection?.state !== 'recorded' &&
      record.delivery !== 'provider-confirmed'
    ) {
      record.delivery = 'none';
    }
    applyApplicationRunPolicy(record);
  }
  async check(record, action, signal, allowHeld = false, capture = null) {
    const { readPage, filling } = this.service;
    if (!record.guard) {
      throw fail('changed');
    }
    checkPolicy(record, allowHeld);
    await this.service.salary.refresh(record, signal);
    const before = await readPage(record.browser, record.url);
    this.service.attention.observe(record, before);
    this.service.holds.observe(record, before);
    await this.service.limits.observe(record, before);
    await this.service.pacing.observe(record, signal, before);
    if (
      applicationPageKey(before) !== record.guard.page ||
      invalidNativeRead(before, action, capture)
    ) {
      this.service.trace({
        event: 'application-review-changed',
        phase: 'native-page',
        pageChanged: applicationPageKey(before) !== record.guard.page,
      });
      throw fail('changed');
    }
    if (record.guard.report) {
      const report = await filling.inspect(record.browser, {
        check: () => signal.throwIfAborted(),
      });
      if (reviewSnapshotKey(report) !== record.guard.report) {
        this.service.trace({
          event: 'application-review-changed',
          phase: 'form-report',
        });
        throw fail('changed');
      }
    }
    signal.throwIfAborted();
    checkPolicy(record, allowHeld);
    if (!allowHeld) {
      await this.service.questionDeferrals.assertAllowed(record, signal);
      await this.service.limits.admit(record);
      signal.throwIfAborted();
    }
  }
}

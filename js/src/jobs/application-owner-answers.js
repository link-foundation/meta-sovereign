import { learnFormAnswerPairs } from '../forms/answer-learning.js';
import { formAnswerPairs } from '../forms/answer-pairs.js';
import { readFormDocument } from '../forms/read-document.js';
import { applicationOwnerDocument } from './application-owner-document.js';
import { applicationSelectors } from './application-page.js';

const fieldSelector =
  'input,textarea,select,[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="listbox"],[contenteditable="true"]';
const holdSelector =
  '[data-qa="captcha"],iframe[src*="captcha"],input[name*="captcha"],input[data-qa="account-captcha-input"],.smart-captcha,[data-smartcaptcha],.g-recaptcha,.h-captcha,.cf-turnstile,[data-qa="account-login-form"],[data-qa-popup-error-code="negotiations-limit-exceeded"],[data-qa="vacancy-response-link-view-topic"],[data-qa="vacancy-response-link-top-again"]';
const groupKey = (pair) => pair.controls.join(',');
const blockedPage = (page) =>
  [
    'challenge',
    'dailyLimit',
    'delivered',
    'error',
    'external',
    'resumeNotVisible',
    'vacancyUnavailable',
  ].some((flag) => page[flag]);
const changed = () =>
  Object.assign(new Error('The native questionnaire changed.'), {
    code: 'jobs-application-owner-answers-changed',
  });

const watchablePage = ({ page, options, attempted, active }) =>
  !options.testMode &&
  !attempted.submit &&
  active &&
  page?.bound &&
  page.scope &&
  page.submit &&
  page.questionIndices?.length &&
  !blockedPage(page);

const plannedQuestions = (record) => {
  const { page, reviewPlan } = record;
  const report = reviewPlan?.inspection;
  if (
    !watchablePage(record) ||
    !report ||
    report.url !== page.url ||
    report.coverage !== 'inspected' ||
    report.challenge?.active ||
    report.navigation?.limited
  ) {
    return [];
  }
  return formAnswerPairs({
    ...report,
    fields: report.fields.filter(
      (field) =>
        field.frame === 'frame-1' && page.questionIndices.includes(field.index)
    ),
  }).filter((pair) => pair.field.type !== 'radio' || pair.field.group?.label);
};

class ApplicationOwnerAnswers {
  constructor(service, record) {
    Object.assign(this, { service, record, page: record.browser.page });
    this.lease = globalThis.crypto.randomUUID();
    this.binding = `__msOwnerAnswer${this.lease.replaceAll('-', '')}`;
  }
  send(action, extra) {
    return this.page.evaluate(applicationOwnerDocument, {
      action,
      lease: this.lease,
      ...extra,
    });
  }
  async arm(pairs) {
    if (!pairs.length) {
      this.armed = false;
      if (this.bound) {
        await this.send('stop');
      }
      return;
    }
    if (!this.bound) {
      await this.page.exposeBinding(this.binding, ({ frame }, lease) => {
        if (lease === this.lease && frame === this.page.mainFrame()) {
          this.wake();
        }
      });
      this.bound = true;
    }
    const identities = new Map(
      pairs.map((pair) => [groupKey(pair), JSON.stringify(pair.members)])
    );
    if (
      this.armed &&
      [...this.identities].some(
        ([group, identity]) => identities.get(group) !== identity
      )
    ) {
      await this.send('stop');
    }
    this.armed = await this.send('attach', {
      binding: this.binding,
      documentKey: this.record.page.documentKey,
      pageUrl: this.record.page.url,
      groups: pairs.map((pair) => pair.controls),
      fieldSelector,
      submitSelector: applicationSelectors.submit,
      letterSelector: applicationSelectors.letter,
      holdSelector,
      delay: 1000,
    });
    this.identities = identities;
  }
  current() {
    return (
      this.armed &&
      !this.suspended &&
      !this.closed &&
      !this.record.closing &&
      !this.record.attempted.submit &&
      this.service.current === this.record
    );
  }
  async read() {
    if (!this.current()) {
      return [];
    }
    const report = await this.page.evaluate(readFormDocument, {
      hhAnswers: this.lease,
    });
    if (!this.current() || !report.ownerEdits || report.reasons.length) {
      return [];
    }
    const versions = new Map(report.ownerEdits);
    return formAnswerPairs({ ...report, frames: [] }).flatMap((pair) => {
      const group = groupKey(pair);
      const version = versions.get(group);
      return version &&
        this.identities.get(group) === JSON.stringify(pair.members)
        ? [{ ...pair, group, version, evidence: `form:hh-owner:${version}` }]
        : [];
    });
  }
  async save() {
    const pairs = await this.read();
    if (!pairs.length) {
      return;
    }
    const check = async () => {
      const fresh = new Map(
        (await this.read()).map((pair) => [pair.key, pair])
      );
      if (
        pairs.some(
          (pair) =>
            fresh.get(pair.key)?.version !== pair.version ||
            fresh.get(pair.key)?.text !== pair.text
        )
      ) {
        throw changed();
      }
    };
    const result = await learnFormAnswerPairs(this.service.store, pairs, {
      profileId: this.record.options.profileId,
      source: 'hh',
      check,
    });
    await this.send('acknowledge', {
      edits: pairs.map(({ group, version }) => [group, version]),
    });
    this.service.trace({
      event: 'application-owner-answers-saved',
      saved: result.saved,
      skipped: result.skipped,
    });
  }
  wake() {
    if (!this.current()) {
      return;
    }
    if (this.pending) {
      this.queued = true;
      return;
    }
    this.pending = this.save()
      .catch(() => this.traceRefusal())
      .finally(() => {
        this.pending = null;
        if (this.queued) {
          this.queued = false;
          this.wake();
        }
      });
  }
  traceRefusal() {
    this.service.trace({ event: 'application-owner-answers-refused' });
  }
  async stop() {
    this.closed = true;
    await this.send('stop').catch(() => {});
    await this.pending;
  }
  async whilePaused(operation) {
    if (!this.armed) {
      return operation();
    }
    this.suspended = true;
    try {
      await this.send('pause').catch(() => this.stop());
      return await operation();
    } finally {
      this.suspended = false;
      if (!this.closed) {
        await this.send('resume').catch(() => this.stop());
      }
    }
  }
}

export const watchApplicationOwnerAnswers = async (service, record) => {
  const page = record.browser?.page;
  if (!page?.exposeBinding || !page?.evaluate || !page?.mainFrame) {
    return;
  }
  const pairs = plannedQuestions(record);
  if (!record.ownerAnswers && !pairs.length) {
    return;
  }
  const watcher = (record.ownerAnswers ??= new ApplicationOwnerAnswers(
    service,
    record
  ));
  if (watcher.closed) {
    return;
  }
  try {
    await watcher.arm(pairs);
  } catch {
    watcher.traceRefusal();
    await watcher.stop();
  }
};

export const withoutApplicationOwnerAnswers = (record, operation) =>
  record.ownerAnswers
    ? record.ownerAnswers.whilePaused(operation)
    : operation();

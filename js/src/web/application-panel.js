import React, { useEffect, useState } from 'react';
import { ApplicationAliasReview } from './application-alias-review-view.js';
import { ApplicationSalaryReceipt } from './application-salary-view.js';
import { ApplicationDraftView } from './application-draft-view.js';
import { FormInspectionReport } from './forms-view.js';
import {
  applicationMayReopen,
  applicationMayRestart,
  applicationOwnsBatchReview,
} from './application-session.js';
import { ApplicationQueueView } from './application-queue-view.js';
import { ApplicationBatchView } from './application-batch-view.js';
import { ApplicationCollectionReceipt } from './application-collection-view.js';
import {
  ApplicationRouteSettings,
  ApplicationRouteReceipt,
} from './application-route-view.js';
import {
  ApplicationPreviewSettings,
  ApplicationPreviewReceipt,
} from './application-preview-view.js';
import { ApplicationResumeView } from './application-resume-view.js';
import {
  ApplicationResumeAliases,
  ApplicationResumeComparison,
} from './application-resume-comparison-view.js';
import { ApplicationLetterSettings } from './application-letter-settings.js';
import {
  ApplicationLimitView,
  ApplicationLimitWaitControls,
} from './application-limit-view.js';
import { applicationLimitHeld } from '../jobs/application-limit-data.js';
import {
  ApplicationConfirmationSettings,
  ApplicationContinuationView,
} from './application-confirmation-view.js';
import { ApplicationPacingSettings } from './application-pacing-view.js';
import {
  ApplicationAnswerSettings,
  ApplicationAnswerReceipt,
} from './application-answer-settings.js';

const el = React.createElement;
const button = (key, label, onClick, disabled) =>
  el(
    'button',
    {
      key,
      type: 'button',
      'data-application-action': key,
      onClick,
      disabled,
    },
    label
  );
const check = (key, label, checked, onChange, disabled) =>
  el(
    'label',
    {
      key,
      className: 'row',
    },
    [
      el('input', {
        key: 'input',
        type: 'checkbox',
        checked,
        disabled,
        'data-application-option': key,
        onChange: (event) => onChange(event.target.checked),
      }),
      el('span', { key: 'label', style: { flex: 1, minWidth: 0 } }, label),
    ]
  );

const Settings = ({ application, disabled, t }) => {
  if (application.intent) {
    return el('p', { className: 'meta' }, t('application.settingsHint'));
  }
  const { options, setOptions } = application;
  const update = (key, value) => setOptions({ ...options, [key]: value });
  return el('fieldset', { className: 'automation-fieldset', disabled }, [
    el('legend', { key: 'legend' }, t('application.settings')),
    el(ApplicationAnswerSettings, { key: 'answers', application, disabled }),
    el(ApplicationPreviewSettings, { key: 'preview', options, setOptions, t }),
    el(ApplicationRouteSettings, { key: 'route', options, setOptions, t }),
    check(
      'vacancyInsights',
      t('application.vacancyInsights'),
      options.vacancyInsights !== false,
      (value) => update('vacancyInsights', value)
    ),
    check(
      'collectVacancies',
      t('application.collectVacancies'),
      options.collectVacancies !== false,
      (value) => update('collectVacancies', value),
      options.vacancyInsights === false
    ),
    el(
      'p',
      { key: 'collection-hint', className: 'meta' },
      t('application.collectionHint')
    ),
    check(
      'compareResume',
      t('application.compareResume'),
      options.compareResume !== false,
      (value) => update('compareResume', value),
      options.vacancyInsights === false
    ),
    check(
      'updateResumeAliases',
      t('application.updateResumeAliases'),
      options.updateResumeAliases !== false &&
        options.vacancyInsights !== false,
      (value) => update('updateResumeAliases', value),
      options.vacancyInsights === false
    ),
    check(
      'autoAnswerViewedVacancy',
      t('application.autoAnswerViewedVacancy'),
      options.autoAnswerViewedVacancy !== false,
      (value) => update('autoAnswerViewedVacancy', value)
    ),
    el(
      'p',
      { key: 'feedback-hint', className: 'meta' },
      t('application.feedbackHint')
    ),
    check(
      'autoSelectResumeLanguage',
      t('application.autoSelectResumeLanguage'),
      options.autoSelectResumeLanguage,
      (value) => update('autoSelectResumeLanguage', value)
    ),
    el(
      'p',
      { key: 'language-hint', className: 'meta' },
      t('application.languagePolicyHint')
    ),
    el(ApplicationLetterSettings, { key: 'letter', options, setOptions, t }),
    el(ApplicationPacingSettings, { key: 'pacing', options, setOptions, t }),
    el(ApplicationConfirmationSettings, {
      key: 'confirmations',
      options,
      setOptions,
      t,
    }),
    check(
      'supervised',
      t('application.supervised'),
      options.supervised,
      (value) =>
        setOptions({
          ...options,
          supervised: value,
          autoExact: value ? false : options.autoExact,
          autoSendExactAnswers: value ? false : options.autoSendExactAnswers,
          autoReuseAnswers: value ? false : options.autoReuseAnswers,
        })
    ),
    check(
      'autoExact',
      t('application.autoExact'),
      options.autoExact,
      (value) => update('autoExact', value),
      options.supervised
    ),
    check(
      'autoSendExactAnswers',
      t('application.autoSendExactAnswers'),
      options.autoSendExactAnswers && !options.testMode,
      (value) => update('autoSendExactAnswers', value),
      options.supervised || options.testMode
    ),
    check(
      'autoReuseAnswers',
      t('application.autoReuseAnswers'),
      options.autoReuseAnswers && !options.testMode,
      (value) => update('autoReuseAnswers', value),
      options.supervised || options.testMode
    ),
    el('label', { key: 'delay', className: 'col' }, [
      t('application.delay'),
      el('input', {
        key: 'input',
        type: 'number',
        min: 0,
        max: 30000,
        step: 100,
        value: options.reviewDelayMs,
        'data-application-delay': true,
        onChange: (event) =>
          update('reviewDelayMs', Number(event.target.value)),
      }),
    ]),
    check('testMode', t('application.testMode'), options.testMode, (value) =>
      update('testMode', value)
    ),
    el('p', { key: 'hint', className: 'meta' }, t('application.settingsHint')),
  ]);
};

const FeedbackReceipt = ({ receipt, t }) =>
  el(
    'p',
    {
      'data-application-feedback-policy': receipt.testMode
        ? 'preview'
        : receipt.autoAnswerViewedVacancy
          ? 'automatic'
          : 'manual',
    },
    t(
      receipt.testMode
        ? 'application.feedbackPreview'
        : receipt.autoAnswerViewedVacancy
          ? 'application.feedbackAutomatic'
          : 'application.feedbackManual'
    )
  );
const Receipt = ({ receipt, api, preparation, idle, t }) =>
  el('div', { className: 'col' }, [
    el(FeedbackReceipt, { key: 'feedback', receipt, t }),
    el(ApplicationCollectionReceipt, { key: 'collection', receipt, t }),
    el(ApplicationPreviewReceipt, { key: 'preview', receipt, t }),
    el(ApplicationResumeComparison, {
      key: 'resume-comparison',
      comparison: receipt.resumeComparison,
      t,
    }),
    el(ApplicationResumeAliases, {
      key: 'resume-aliases',
      result: receipt.resumeAliases,
      t,
      children: el(ApplicationAliasReview, {
        key: `review:${receipt.requestId}:${receipt.resumeAliases?.resume?.exportId}:${receipt.resumeAliases?.catalogRevision}`,
        api,
        receipt,
        preparation,
        idle,
        t,
      }),
    }),
    el(ApplicationRouteReceipt, { key: 'route', receipt, t }),
    el(ApplicationSalaryReceipt, { key: 'salary', receipt }),
    el(
      'p',
      {
        key: 'language',
        'data-application-language-policy': receipt.autoSelectResumeLanguage
          ? 'automatic'
          : 'manual',
      },
      t(
        receipt.autoSelectResumeLanguage
          ? 'application.languageAutomatic'
          : 'application.languageManual'
      )
    ),
    el('p', { key: 'url', className: 'meta' }, receipt.url),
    el(
      'p',
      { key: 'slot', className: 'meta' },
      t('application.slot', { slot: receipt.browserSlot })
    ),
    el(
      'p',
      { key: 'state', role: 'status', 'data-application-state': receipt.state },
      t(`application.state.${receipt.state}`)
    ),
    el(
      'p',
      {
        key: 'delivery',
        role: 'status',
        'data-application-delivery': receipt.delivery,
      },
      t(`application.delivery.${receipt.delivery}`)
    ),
    receipt.recruiterChat
      ? el(
          'p',
          {
            key: 'recruiter-chat',
            role: 'status',
            'data-application-recruiter-chat': receipt.recruiterChat,
          },
          t(`application.recruiterChat.${receipt.recruiterChat}`)
        )
      : null,
    receipt.recruiterReply
      ? el(
          'p',
          {
            key: 'recruiter-reply',
            role: 'status',
            'data-application-recruiter-reply': receipt.recruiterReply,
          },
          t(`application.recruiterReply.${receipt.recruiterReply}`)
        )
      : null,
    receipt.recruiterDismissal
      ? el(
          'p',
          {
            key: 'recruiter-dismissal',
            role: 'status',
            'data-application-recruiter-dismissal': receipt.recruiterDismissal,
          },
          t(`application.recruiterDismissal.${receipt.recruiterDismissal}`)
        )
      : null,
    receipt.letterAttachment
      ? el(
          'p',
          {
            key: 'letter',
            role: 'status',
            'data-application-letter-attachment': receipt.letterAttachment,
          },
          t(`application.attachment.${receipt.letterAttachment}`)
        )
      : el(
          'p',
          { key: 'letter', 'data-application-letter-state': receipt.letter },
          t(`application.letter.${receipt.letter}`)
        ),
    receipt.testMode
      ? el('p', { key: 'test', role: 'note' }, t('application.testMode'))
      : null,
    receipt.supervised
      ? el(
          'p',
          {
            key: 'supervised',
            role: 'note',
            'data-application-supervised': true,
          },
          t('application.supervisedHint')
        )
      : null,
    receipt.hold
      ? el(
          'p',
          { key: 'hold', role: 'alert', 'data-application-hold': receipt.hold },
          t('application.hold', {
            reason: t(`application.hold.${receipt.hold}`),
          })
        )
      : null,
    receipt.reentryAvailable
      ? el(
          'p',
          { key: 'reentry', role: 'note', 'data-application-reentry': true },
          t('application.reenterHint')
        )
      : null,
    receipt.autoExact && !receipt.hold
      ? el(
          'p',
          { key: 'auto', role: 'note' },
          t('application.automaticDelay', { delay: receipt.reviewDelayMs })
        )
      : null,
    receipt.code
      ? el(
          'p',
          { key: 'refusal', role: 'alert' },
          `${t('application.refused')} (${receipt.code})`
        )
      : null,
    receipt.vacancy
      ? el('details', { key: 'vacancy', open: true }, [
          el('summary', { key: 'title' }, receipt.vacancy.title),
          el(
            'p',
            {
              key: 'description',
              style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
              'data-application-description': true,
            },
            receipt.vacancy.description
          ),
        ])
      : null,
    el(ApplicationDraftView, { key: 'draft', receipt, t }),
    receipt.report
      ? el(FormInspectionReport, { key: 'report', report: receipt.report })
      : null,
  ]);

const canRestore = (admitted, confirmed, receipt) =>
  admitted &&
  confirmed &&
  receipt.state === 'review' &&
  Boolean(receipt.draft) &&
  (!receipt.attempted.submit || receipt.dailyRejection === 'recorded');
const canEnter = (ready, confirmed, receipt) =>
  ready && confirmed && receipt.state === 'ready' && !receipt.attempted.enter;
const canOpenForm = (ready, confirmed, receipt) =>
  canEnter(ready, confirmed, receipt) &&
  !receipt.hold &&
  !receipt.page.scope &&
  !receipt.page.submit &&
  !receipt.page.questions &&
  !receipt.attempted.submit &&
  receipt.delivery === 'none';
const canBackup = (ready, confirmed, receipt) =>
  ready &&
  confirmed &&
  ['review', 'paused', 'deferred'].includes(receipt.state) &&
  !receipt.attempted.submit;
const prefillLabel = (receipt) =>
  receipt.autoExact && !receipt.hold
    ? 'application.prefillAutomatic'
    : 'application.prefill';
const PrefillControls = ({ receipt, action, writable, t }) =>
  receipt.supervised
    ? el(React.Fragment, null, [
        button(
          'answers',
          t('application.answers'),
          action('Prefill', { part: 'answers', confirm: true }),
          !writable
        ),
        button(
          'letter',
          t('application.letter'),
          action('Prefill', { part: 'cover-letter', confirm: true }),
          !writable || receipt.letter === 'not-requested'
        ),
      ])
    : button(
        'prefill',
        t(prefillLabel(receipt)),
        action('Prefill', { confirm: true }),
        !writable
      );
const nativeAdmission = (application, idle, confirmed) => {
  const receipt = application.receipt;
  const ready = idle && application.known && receipt.active;
  const admitted = ready && !applicationLimitHeld(application);
  const payAllowed =
    !receipt.salaryAdmission || receipt.salaryAdmission.action === 'apply';
  const writable =
    admitted &&
    confirmed &&
    receipt.state === 'review' &&
    !receipt.attempted.submit;
  return { ready, admitted, payAllowed, writable };
};
const canDeferQuestions = (ready, confirmed, receipt) =>
  canBackup(ready, confirmed, receipt) &&
  receipt.page?.questions &&
  !receipt.paused &&
  !receipt.testMode;
const attachmentControl = (receipt, action, admitted, t) => {
  const status = receipt.letterAttachment;
  if (!['search', 'offered', 'draft', 'ready'].includes(status)) {
    return null;
  }
  const name = status === 'ready' ? 'letter-send' : 'letter-prepare';
  return button(
    name,
    t(`application.attachment.${status === 'search' ? 'check-search' : name}`),
    action('Advance', { action: name, confirm: true }),
    !admitted || receipt.paused || Boolean(receipt.recruiterChat)
  );
};
const NativeControls = ({ application, idle, confirmed, t }) => {
  const receipt = application.receipt;
  const { ready, admitted, payAllowed, writable } = nativeAdmission(
    application,
    idle,
    confirmed
  );
  const action = (name, input) => () => application.action(name, input);
  return el('div', { className: 'col' }, [
    el(ApplicationResumeView, { key: 'resume', receipt, action, writable, t }),
    el(ApplicationContinuationView, {
      key: 'continuation',
      receipt,
      application,
      ready: admitted && payAllowed,
      confirmed,
      t,
    }),
    el('div', { key: 'actions', className: 'row' }, [
      button('read', t('application.read'), action('Read'), !ready),
      receipt.recruiterSkipTarget
        ? button(
            'skip-recruiter',
            t('application.recruiterSkip'),
            action('Advance', {
              action: 'skip-recruiter',
              confirm: true,
              recruiterSkipTarget: receipt.recruiterSkipTarget,
            }),
            !ready
          )
        : null,
      attachmentControl(receipt, action, admitted && confirmed, t),
      button(
        'form',
        t('application.form'),
        action('Advance', { action: 'form', confirm: true }),
        !canOpenForm(admitted && payAllowed, confirmed, receipt)
      ),
      button(
        'enter',
        t(
          receipt.applyFromVacancyPage === false
            ? 'application.enterFromSearch'
            : receipt.autoSelectResumeLanguage
              ? 'application.enterWithLanguage'
              : 'application.enter'
        ),
        action('Advance', { action: 'enter', confirm: true }),
        !canEnter(admitted && payAllowed, confirmed, receipt)
      ),
      el(PrefillControls, { key: 'prefill', receipt, action, writable, t }),
      receipt.reentryAvailable
        ? button(
            'reenter',
            t(
              receipt.applyFromVacancyPage === false
                ? 'application.enterFromSearch'
                : receipt.autoSelectResumeLanguage
                  ? 'application.enterWithLanguage'
                  : 'application.reenter'
            ),
            action('Advance', { action: 'reenter', confirm: true }),
            !admitted || !confirmed || !payAllowed
          )
        : null,
      button(
        'submit',
        t('application.submit'),
        action('Advance', { action: 'submit', confirm: true }),
        !writable || !payAllowed
      ),
      button(
        'backup',
        t('application.backup'),
        action('Backup', { confirm: true }),
        !canBackup(ready, confirmed, receipt)
      ),
      button(
        'defer',
        t('application.defer'),
        action('Defer', { confirm: true }),
        !canBackup(ready, confirmed, receipt) || !receipt.page?.questions
      ),
      button(
        'defer-questions',
        t('application.deferQuestions'),
        action('DeferQuestions', { confirm: true }),
        !canDeferQuestions(ready, confirmed, receipt)
      ),
      button(
        'restore',
        t('application.restore'),
        action('Restore', { confirm: true }),
        !canRestore(admitted, confirmed, receipt)
      ),
      button(
        'close',
        t(
          receipt.delivery === 'provider-confirmed' &&
            ownsBatchReview(application)
            ? 'application.batch.closeDeliveryReview'
            : 'application.close'
        ),
        action('Close'),
        !ready
      ),
    ]),
    check(
      'paused',
      t('application.pause'),
      receipt.paused,
      (paused) => application.action('Mode', { paused }),
      !idle || !application.known
    ),
    check(
      'noQuestionnaires',
      t('application.noQuestionnaires'),
      receipt.noQuestionnaires,
      (noQuestionnaires) => application.action('Mode', { noQuestionnaires }),
      !idle || !application.known
    ),
    el(
      'p',
      { key: 'session', className: 'meta' },
      t('application.sessionHint')
    ),
  ]);
};

const sameSelection = (application) =>
  application.intent?.url === application.target?.url &&
  application.intent?.browserSlot === application.target?.browserSlot;
const canStart = (application) =>
  application.known &&
  (application.missing || applicationMayRestart(application.receipt)) &&
  Boolean(application.target) &&
  !application.intent;
const canRelease = (application) =>
  application.known &&
  !application.receipt?.active &&
  Boolean(application.intent || application.receipt);
const canReopen = ({ known, receipt, intent }) =>
  known && intent && applicationMayReopen(receipt);

const Context = ({ application, supported, t }) =>
  el(React.Fragment, null, [
    !supported
      ? el(
          'p',
          { key: 'unavailable', role: 'status' },
          t('application.unavailable')
        )
      : null,
    !application.target && !application.intent
      ? el('p', { key: 'choose' }, t('application.choose'))
      : null,
    application.target && !application.intent
      ? el('p', { key: 'target', className: 'meta' }, application.target.url)
      : null,
    application.intent && application.target && !sameSelection(application)
      ? el('p', { key: 'bound', role: 'note' }, t('application.bound'))
      : null,
  ]);
const Status = ({ application, preparation, idle, t }) =>
  el(React.Fragment, null, [
    !application.known && (application.target || application.intent)
      ? el(
          'p',
          { key: 'unknown', role: 'status', 'data-application-unknown': true },
          t('application.unknown')
        )
      : null,
    application.missing
      ? el(
          'p',
          { key: 'missing', role: 'status', 'data-application-missing': true },
          t('application.missing')
        )
      : null,
    application.error
      ? el(
          'p',
          { key: 'error', role: 'alert' },
          `${t('application.failed')} (${application.error})`
        )
      : null,
    application.busy
      ? el('p', { key: 'busy', role: 'status' }, t('application.working'))
      : null,
    application.receipt
      ? el(Receipt, {
          key: 'receipt',
          receipt: application.receipt,
          api: application.api,
          preparation,
          idle,
          t,
        })
      : null,
  ]);
const RecoveryControls = ({
  application,
  idle,
  recoveryIdle,
  supported,
  t,
}) => {
  const blocked = !idle || !supported;
  return el('div', { className: 'row' }, [
    button(
      'start',
      t('application.start'),
      application.start,
      blocked ||
        (application.queue?.pacing?.waiting &&
          !application.options?.testMode) ||
        !canStart(application)
    ),
    button(
      'recover',
      t('application.recover'),
      application.recover,
      !recoveryIdle || !supported || !(application.intent || application.target)
    ),
    button(
      'reopen',
      t('application.reopen'),
      application.reopen,
      blocked || !canReopen(application)
    ),
    button(
      'release',
      t('application.release'),
      application.release,
      !recoveryIdle || !canRelease(application)
    ),
    button(
      'stop',
      t('application.stop'),
      application.stop,
      application.stopping || !(application.busy || application.occupied)
    ),
  ]);
};
const ownsBatchReview = (application) =>
  applicationOwnsBatchReview(application.batch?.receipt, application.receipt);
const recoveryIdle = (application, busy) =>
  !application.busy &&
  (!busy || ['application-owned', 'application-batch'].includes(busy));
export const ApplicationPanel = ({ state, t }) => {
  const application = state.application;
  const [confirmed, setConfirmed] = useState(false);
  useEffect(() => {
    setConfirmed(false);
  }, [
    application.receipt?.revision,
    application.receipt?.state,
    application.target?.url,
    application.target?.browserSlot,
  ]);
  const supported = state.capabilities?.applicationReview === true;
  const canRecoverNow = recoveryIdle(application, state.busy);
  const idle =
    canRecoverNow &&
    (state.busy !== 'application-batch' || ownsBatchReview(application));
  return el(
    'section',
    {
      className: 'card col',
      'data-application-panel': true,
      'aria-label': t('application.title'),
    },
    [
      el('h3', { key: 'title' }, t('application.title')),
      el('p', { key: 'hint', role: 'note' }, t('application.hint')),
      el(Context, { key: 'context', application, supported, t }),
      el(Settings, {
        key: 'settings',
        application,
        t,
        disabled: !idle || Boolean(application.intent) || !supported,
      }),
      el(ApplicationLimitView, { key: 'limit', application, t }),
      el(Status, {
        key: 'status',
        application,
        preparation: state.cvTechnology?.preparation,
        idle: idle && supported,
        t,
      }),
      el(ApplicationAnswerReceipt, {
        key: 'answer-context',
        receipt: application.receipt,
      }),
      check(
        'confirm',
        t('application.confirm'),
        confirmed,
        setConfirmed,
        !idle || !supported
      ),
      el(RecoveryControls, {
        key: 'recovery',
        application,
        idle,
        recoveryIdle: canRecoverNow,
        supported,
        t,
      }),
      el(ApplicationLimitWaitControls, {
        key: 'limit-wait',
        application,
        confirmed,
        idle: idle && supported,
        t,
      }),
      application.receipt
        ? el(NativeControls, {
            key: 'native',
            application,
            idle: idle && supported,
            confirmed,
            t,
          })
        : null,
      el(ApplicationQueueView, {
        key: 'queue',
        application,
        idle: idle && supported,
        confirmed,
        t,
      }),
      el(ApplicationBatchView, { key: 'batch', application, supported, t }),
    ]
  );
};

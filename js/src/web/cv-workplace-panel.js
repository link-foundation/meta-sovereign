import React from 'react';
import {
  cvWorkplaceMembership,
  cvWorkplaceUsesMembership,
} from '../jobs/cv-workplace-membership.js';
import { CvWorkplaceFields } from './cv-workplace-fields.js';
import { PreparationReceipt } from './cv-prepare-panel.js';
import { Busy } from './spinner.js';
import { HhExperienceWorkplace } from './cv-experience-hh-workplace.js';
import {
  cvWorkplaceValues,
  cvWorkplaceRecordId,
} from '../jobs/cv-workplace-plan.js';
import { cvPreparationActive } from '../jobs/cv-prepare-record.js';

const el = React.createElement;
const button = (action, handler, disabled, t) =>
  el(
    'button',
    {
      key: action,
      type: 'button',
      onClick: handler,
      disabled,
      'data-cv-workplace-action': action,
    },
    t(`cvWorkplace.${action}`)
  );
const valueLabel = (plan, field, value, t) => {
  if (field === 'resumes') {
    return (
      value
        .map(
          (row) =>
            `${row.hash} · ${t(row.checked ? 'cvWorkplace.yes' : 'cvWorkplace.no')}`
        )
        .join('\n') || t('cvWorkplace.empty')
    );
  }
  if (field === 'current') {
    return t(value ? 'cvWorkplace.yes' : 'cvWorkplace.no');
  }
  const language = plan.source.identity.language;
  if (field === 'areaId') {
    return (
      plan.metadata.areas.find((row) => row.id === value)?.[language].name ??
      t('cvWorkplace.empty')
    );
  }
  if (field === 'industryIds') {
    return (
      value
        .map(
          (id) =>
            plan.metadata.industries.find((row) => row.id === id)[language].name
        )
        .join(' · ') || t('cvWorkplace.empty')
    );
  }
  return value || t('cvWorkplace.empty');
};
const QueuePlanActions = ({ queue, plan, idle, t }) => {
  const { fingerprint, source } = plan;
  const alreadyQueued = queue.items.some(
    (item) => item.fingerprint === fingerprint
  );
  const selected = queue.selected;
  const canPair =
    selected &&
    selected.language !== source.identity.language &&
    !alreadyQueued;
  return el('div', { className: 'row wrap' }, [
    button('queueAdd', () => queue.add(fingerprint), !idle || alreadyQueued, t),
    selected
      ? button(
          'queuePairAdd',
          () => queue.add(fingerprint, selected.fingerprint),
          !idle || !canPair,
          t
        )
      : button(
          'queuePairSelect',
          () => queue.select(plan),
          !idle || alreadyQueued,
          t
        ),
  ]);
};
const Plan = ({ state, idle, ready, t }) => {
  const plan = state.plan;
  if (!plan) {
    return null;
  }
  const queued = state.queue?.items.find(
    (item) => item.fingerprint === plan.fingerprint
  );
  const preparationDisabled =
    !idle ||
    !ready ||
    Boolean(queued?.counterpartFingerprint) ||
    Boolean(
      state.native?.active ||
      state.native?.unknown ||
      ['saved', 'unconfirmed', 'interrupted'].includes(state.native?.row?.phase)
    );
  return el(
    'section',
    { className: 'col', 'data-cv-workplace-plan': plan.status },
    [
      el('h4', { key: 'title' }, t(`cvWorkplace.${plan.status}`)),
      el(
        'p',
        { key: 'identity', className: 'meta' },
        `${plan.source.identity.title} · ${plan.source.identity.language.toUpperCase()} · ${plan.source.identity.hash} · ${plan.source.identity.exportId}`
      ),
      plan.recordId !== null
        ? el(
            'p',
            { key: 'record', className: 'meta' },
            `${t(plan.operation === 'copy' ? 'cvWorkplace.originalRecord' : 'cvPrepare.recordId')}: ${plan.recordId} · ${plan.source.job.company} · ${plan.source.job.position}`
          )
        : el(
            'p',
            { key: 'record', className: 'meta' },
            plan.operation === 'add'
              ? t('cvWorkplace.add')
              : `${plan.source.job.company} · ${plan.source.job.position} · ${t('experiencePlan.workplaceResolve')}`
          ),
      ...plan.changes.map((change) =>
        el(
          'div',
          {
            key: change.field,
            className: 'col',
            'data-cv-workplace-change': change.field,
          },
          [
            el('h5', { key: 'field' }, t(`cvWorkplace.${change.field}`)),
            el(
              'span',
              { key: 'before-label', className: 'meta' },
              t(
                change.field === 'resumes'
                  ? 'cvWorkplace.membershipBefore'
                  : 'cvWorkplace.before'
              )
            ),
            el(
              'pre',
              {
                key: 'before',
                style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
              },
              valueLabel(plan, change.field, change.before, t)
            ),
            el(
              'span',
              { key: 'after-label', className: 'meta' },
              t(
                change.field === 'resumes' &&
                  ['add', 'copy'].includes(plan.operation)
                  ? 'cvWorkplace.copySelection'
                  : 'cvWorkplace.after'
              )
            ),
            el(
              'pre',
              {
                key: 'after',
                style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
              },
              valueLabel(plan, change.field, change.after, t)
            ),
          ]
        )
      ),
      el(
        'p',
        {
          key: 'fingerprint',
          className: 'meta',
          style: { overflowWrap: 'anywhere' },
        },
        plan.fingerprint
      ),
      plan.status === 'draft'
        ? button('approve', state.approve, !idle, t)
        : [
            state.native
              ? el(HhExperienceWorkplace, {
                  key: 'native',
                  job: state.native,
                  t,
                })
              : null,
            plan.recordId !== null || plan.operation === 'add'
              ? button('prepare', state.prepare, preparationDisabled, t)
              : null,
            plan.recordId !== null && !plan.operation && !plan.experience
              ? button(
                  'prepareAndVerify',
                  state.prepareAndVerify,
                  preparationDisabled || Boolean(queued),
                  t
                )
              : null,
            plan.recordId !== null &&
            !plan.operation &&
            !plan.experience &&
            state.queue
              ? el(QueuePlanActions, {
                  key: 'queue-actions',
                  plan,
                  queue: state.queue,
                  idle,
                  t,
                })
              : null,
          ],
    ]
  );
};
const Source = ({ state, exports, idle, t }) =>
  el('div', { className: 'col' }, [
    el('label', { key: 'export', className: 'chat-form-field' }, [
      el('span', { key: 'label' }, t('cvWorkplace.export')),
      el(
        'select',
        {
          key: 'select',
          value: state.choice,
          disabled: !idle,
          'data-cv-workplace-export': true,
          onChange: (event) => state.choose(event.target.value),
        },
        [
          el('option', { key: 'none', value: '' }, t('technology.choose')),
          ...exports.map((row) =>
            el(
              'option',
              {
                key: `${row.exportId}:${row.hash}`,
                value: `${row.exportId}:${row.hash}`,
              },
              `${row.title} · ${row.language.toUpperCase()} · ${row.hash}`
            )
          ),
        ]
      ),
    ]),
    button(
      state.operation === 'add' ? 'loadAddSource' : 'loadSource',
      () => state.loadSource(exports),
      !idle || !state.choice,
      t
    ),
    state.source && state.operation !== 'add'
      ? el('label', { key: 'job', className: 'chat-form-field' }, [
          el('span', { key: 'label' }, t('cvWorkplace.job')),
          el(
            'select',
            {
              key: 'select',
              value: state.source.jobIndex,
              disabled: !idle,
              'data-cv-workplace-job': true,
              onChange: (event) =>
                state.loadSource(exports, Number(event.target.value)),
            },
            state.jobs.map((job) =>
              el(
                'option',
                { key: job.index, value: job.index },
                `${job.company} · ${job.position}`
              )
            )
          ),
        ])
      : null,
    state.operation === 'add'
      ? null
      : el('label', { key: 'record', className: 'chat-form-field' }, [
          el(
            'span',
            { key: 'label' },
            t(
              state.operation === 'copy'
                ? 'cvWorkplace.originalRecord'
                : 'cvPrepare.recordId'
            )
          ),
          el('input', {
            key: 'input',
            value: state.recordId,
            inputMode: 'numeric',
            maxLength: 100,
            disabled: !idle,
            'data-cv-workplace-record': true,
            onChange: (event) => state.setRecordId(event.target.value),
          }),
        ]),
  ]);
const validWorkplaceReview = (review) => {
  let valid = false;
  try {
    cvWorkplaceValues(review.fields);
    if (review.operation !== 'add') {
      cvWorkplaceRecordId(review.recordId);
    }
    if (cvWorkplaceUsesMembership(review.operation)) {
      cvWorkplaceMembership(
        review.membership?.resumes,
        review.source?.identity.hash,
        review.operation
      );
    }
    valid = Boolean(
      review.source &&
      (review.source.job === null) === (review.operation === 'add')
    );
  } catch {
    /* Keep incomplete edits editable. */
  }
  return valid;
};
const Membership = ({ review, idle, capable, t }) =>
  el('div', { key: 'membership', className: 'col' }, [
    el(
      'p',
      { key: 'hint', className: 'meta' },
      t(
        review.operation === 'copy'
          ? 'cvWorkplace.copyHint'
          : 'cvWorkplace.detachHint'
      )
    ),
    button(
      'loadMembership',
      review.loadMembership,
      !idle ||
        !review.source ||
        !/^\d{1,100}$/u.test(review.recordId) ||
        !capable,
      t
    ),
    review.membership
      ? el(
          'pre',
          {
            key: 'rows',
            'data-cv-workplace-membership': true,
            style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
          },
          valueLabel(null, 'resumes', review.membership.resumes, t)
        )
      : null,
  ]);
const ExperienceWorkplaceReview = ({ review, idle, ready, t }) => {
  if (!review) {
    return null;
  }
  return el(
    'section',
    {
      className: 'col card',
      tabIndex: -1,
      'data-experience-workplace-review': true,
    },
    [
      el('div', { key: 'heading', className: 'row wrap' }, [
        el('h4', { key: 'title' }, t('experiencePlan.workplaceReview')),
        el(
          'button',
          {
            key: 'close',
            type: 'button',
            disabled:
              !idle ||
              Boolean(
                review.native?.active ||
                review.native?.unknown ||
                review.native?.busy
              ),
            onClick: review.dismiss,
          },
          t('experiencePlan.workplaceDismiss')
        ),
      ]),
      review.loadError
        ? el('div', { key: 'error', className: 'row wrap' }, [
            el('p', { key: 'text', role: 'alert' }, t('cvWorkplace.loadError')),
            button('reload', review.reload, !idle, t),
          ])
        : null,
      !review.loadError && !review.plan
        ? el(Busy, { key: 'load' }, t('common.loading'))
        : null,
      !review.matchingSlot &&
      (review.plan?.recordId || review.plan?.operation === 'add')
        ? el(
            'p',
            { key: 'slot', className: 'meta' },
            t('experiencePlan.workplaceSlot', { slot: review.browserSlot })
          )
        : null,
      ...(review.plan?.experience.unapplied ?? []).map((field) =>
        el(
          'p',
          { key: field, className: 'meta' },
          t('experiencePlan.workplaceUnapplied', {
            field: t(
              field === 'media'
                ? 'experiencePlan.media'
                : `cvExperience.${field}`
            ),
          })
        )
      ),
      el(Plan, {
        key: 'review',
        state: review,
        idle,
        ready: ready && review.matchingSlot,
        t,
      }),
    ]
  );
};
const queueStatusKey = (item, first, observing) => {
  if (item.status === 'saved') {
    return 'queueSaved';
  }
  if (item.status === 'withdrawn') {
    return 'queueWithdrawn';
  }
  if (observing) {
    return 'queueActive';
  }
  if (item !== first) {
    return 'queueWaiting';
  }
  return item.attemptState === 'saved' ? 'queueOwnerEdits' : 'queuePending';
};
const WorkplaceQueue = ({ queue, idle, ready, t }) => {
  const first = queue?.items.find((item) => item.status === 'pending');
  return queue
    ? el('section', { className: 'col', 'data-cv-workplace-queue': true }, [
        el('h4', { key: 'title' }, t('cvWorkplace.queueTitle')),
        queue.selected
          ? el('div', { key: 'pair', className: 'col' }, [
              el(
                'p',
                {
                  key: 'hint',
                  role: 'status',
                  'data-cv-workplace-pair-selected': true,
                },
                t('cvWorkplace.queuePairSelected', {
                  identity: `${queue.selected.title} · ${queue.selected.language.toUpperCase()} · ${queue.selected.company} · ${queue.selected.position}`,
                })
              ),
              button('queuePairClear', queue.clearSelection, !idle, t),
            ])
          : null,
        queue.failed
          ? el(
              'p',
              { key: 'failed', role: 'status' },
              t('cvWorkplace.queueError')
            )
          : null,
        first &&
          el('label', { key: 'dedicated-editor', className: 'row' }, [
            el('input', {
              key: 'choice',
              type: 'checkbox',
              checked: queue.dedicatedEditor,
              disabled:
                !idle || !ready || cvPreparationActive(first.attemptState),
              onChange: (event) =>
                queue.setDedicatedEditor(event.target.checked),
              'data-cv-workplace-queue-editor': true,
            }),
            t('cvWorkplace.queueDedicatedEditor'),
          ]),
        ...queue.items.map((item) => {
          const observing = cvPreparationActive(item.attemptState);
          const label = queueStatusKey(item, first, observing);
          return el(
            'div',
            {
              className: 'col',
              key: item.fingerprint,
              'data-cv-workplace-queue-item': item.fingerprint,
              'data-cv-workplace-queue-state': item.status,
              'data-cv-workplace-queue-attempt': item.attemptState,
            },
            [
              el(
                'p',
                { key: 'workplace' },
                [
                  item.company,
                  item.position,
                  item.language.toUpperCase(),
                  item.recordId,
                ].join(' · ')
              ),
              el(
                'p',
                { key: 'state', className: 'meta', role: 'status' },
                t(`cvWorkplace.${label}`)
              ),
              item.status === 'pending'
                ? el('div', { key: 'actions', className: 'row' }, [
                    item === first &&
                      button(
                        'queuePrepare',
                        () => queue.prepare(item),
                        !idle || !ready || observing,
                        t
                      ),
                    item === first &&
                      button(
                        'queueObserve',
                        () => queue.prepare(item, true),
                        !idle || !ready || observing,
                        t
                      ),
                    button(
                      item.counterpartFingerprint
                        ? 'queueWithdrawPair'
                        : 'queueWithdraw',
                      () => queue.withdraw(item),
                      !idle ||
                        observing ||
                        queue.items.some(
                          (candidate) =>
                            candidate.fingerprint ===
                              item.counterpartFingerprint &&
                            cvPreparationActive(candidate.attemptState)
                        ),
                      t
                    ),
                  ])
                : null,
            ]
          );
        }),
        button('queueReload', queue.reload, !idle, t),
      ])
    : null;
};
export const CvWorkplaceReview = ({ state, t }) => {
  const review = state.cvWorkplace;
  const preparation = state.cvTechnology.preparation;
  const idle = !state.busy;
  const valid = validWorkplaceReview(review);
  const ready = preparation.ready && state.capabilities?.cvSaveWatch === true;
  return el(
    'section',
    {
      className: 'col',
      'data-cv-workplace-review': true,
      style: { minWidth: 0, overflowWrap: 'anywhere' },
    },
    [
      el('h3', { key: 'title' }, t('cvWorkplace.title')),
      el(ExperienceWorkplaceReview, {
        key: 'experience',
        review: review.experienceReview,
        idle,
        ready,
        t,
      }),
      el(
        'p',
        { key: 'hint', className: 'meta' },
        t(
          review.operation === 'add'
            ? 'cvWorkplace.addHint'
            : 'cvWorkplace.hint'
        )
      ),
      el('label', { key: 'operation', className: 'chat-form-field' }, [
        el('span', { key: 'label' }, t('cvWorkplace.operation')),
        el(
          'select',
          {
            key: 'select',
            value: review.operation ?? 'update',
            disabled: !idle,
            'data-cv-workplace-operation': true,
            onChange: (event) => review.setOperation(event.target.value),
          },
          ['update', 'add', 'copy', 'detach'].map((value) =>
            el('option', { key: value, value }, t(`cvWorkplace.${value}`))
          )
        ),
      ]),
      el(Source, {
        key: 'source',
        state: review,
        exports: state.resumeExports.exports.filter(
          (row) => row.browserSlot === state.values.browserSlot
        ),
        idle,
        t,
      }),
      cvWorkplaceUsesMembership(review.operation)
        ? el(Membership, {
            key: 'membership',
            review,
            idle,
            capable: state.capabilities?.cvSaveWatch === true,
            t,
          })
        : null,
      review.operation !== 'detach'
        ? el(CvWorkplaceFields, { key: 'fields', state: review, idle, t })
        : null,
      el('div', { key: 'actions', className: 'row' }, [
        button('propose', review.propose, !idle || !valid, t),
        button('reload', review.reload, !idle, t),
      ]),
      review.loadError
        ? el('p', { key: 'error', role: 'status' }, t('cvWorkplace.loadError'))
        : null,
      el(Plan, {
        key: 'plan',
        state: review,
        idle,
        ready,
        t,
      }),
      el(WorkplaceQueue, { key: 'queue', queue: review.queue, idle, ready, t }),
      preparation.needsRecovery
        ? el(
            'p',
            {
              key: 'recovery',
              role: 'status',
              'data-cv-preparation-recovery': true,
            },
            t('cvPrepare.recovery')
          )
        : null,
      el('div', { key: 'recovery-actions', className: 'row' }, [
        button('status', preparation.reload, !idle, t),
        preparation.canCancel
          ? button('cancel', preparation.cancel, !idle, t)
          : null,
      ]),
      el(PreparationReceipt, {
        key: 'receipt',
        result: preparation.cancellation ?? preparation.preparation,
        t,
      }),
    ]
  );
};

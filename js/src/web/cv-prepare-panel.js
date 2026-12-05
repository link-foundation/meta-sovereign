import React from 'react';
import { cvTechnologyFieldLabel } from './cv-technology-view.js';
import { HH_ALIAS_EDITOR_SLOT } from '../jobs/cv-prepare-record.js';
import { applicationBilingualChange } from '../jobs/cv-application-evidence.js';
import { sameCvReviewApplication } from '../jobs/cv-technology-result.js';

const el = React.createElement;
const cancelledPreparation = (state) =>
  state.cancellation ??
  (state.preparation?.state === 'cancelled' ? state.preparation : null);
const WorkplacePreparation = ({
  change,
  review,
  state,
  editor,
  idle,
  evidenceHeld,
  t,
}) => {
  const [recordId, setRecordId] = React.useState('');
  const ready = idle && state.ready && /^\d{1,100}$/u.test(recordId);
  return el(
    'div',
    { className: 'col', 'data-cv-prepare-workplace': change.id },
    [
      el(
        'p',
        { key: 'job', className: 'meta' },
        `${change.language.toUpperCase()} · ${cvTechnologyFieldLabel(review, change, t)}`
      ),
      el('label', { key: 'record', className: 'chat-form-field' }, [
        el('span', { key: 'label' }, t('cvPrepare.recordId')),
        el('input', {
          key: 'input',
          value: recordId,
          inputMode: 'numeric',
          maxLength: 100,
          disabled: !idle,
          'data-cv-prepare-record': change.id,
          onChange: (event) => setRecordId(event.target.value),
        }),
      ]),
      el(
        'button',
        {
          key: 'prepare',
          type: 'button',
          disabled: !ready || evidenceHeld,
          onClick: () => state.prepare(review, change, { ...editor, recordId }),
          'data-cv-prepare-change': change.id,
        },
        t('cvPrepare.description')
      ),
      editor.observeSave
        ? el(
            'button',
            {
              key: 'observe-existing',
              type: 'button',
              disabled: !ready,
              onClick: () =>
                state.prepare(review, change, {
                  ...editor,
                  recordId,
                  observeExisting: true,
                }),
              'data-cv-observe-existing': change.id,
            },
            t('cvPrepare.observeWorkplace')
          )
        : null,
    ]
  );
};
export const PreparationReceipt = ({ result, t }) =>
  result
    ? el(
        'div',
        {
          key: 'result',
          role: 'status',
          'data-cv-preparation-state': result.state,
          'data-cv-preparation-request': result.requestId,
        },
        [
          el(
            'p',
            { key: 'state' },
            t(
              result.observeExisting && result.state === 'awaiting-save'
                ? 'cvPrepare.observingExisting'
                : result.reviewKind === 'workplace' &&
                    ['opening', 'preparing'].includes(result.state)
                  ? `cvWorkplace.${result.state}`
                  : `cvPrepare.${result.state}`
            )
          ),
          el(
            'p',
            { key: 'identity', className: 'meta' },
            [
              result.language?.toUpperCase(),
              result.hash,
              result.requestId,
              result.updatedAt,
            ]
              .filter(Boolean)
              .join(' · ')
          ),
          result.editorBrowserSlot
            ? el(
                'p',
                { key: 'editor', className: 'meta' },
                `${t('application.aliasEditorSlot')} · ${result.editorBrowserSlot}`
              )
            : null,
          result.recordId
            ? el(
                'p',
                { key: 'record', className: 'meta' },
                `${t(result.operation === 'copy' ? 'cvWorkplace.originalRecord' : 'cvPrepare.recordId')}: ${result.recordId}`
              )
            : result.operation === 'add'
              ? el(
                  'p',
                  { key: 'record', className: 'meta' },
                  t('cvWorkplace.add')
                )
              : null,
          result.ownerSave
            ? el(
                'p',
                {
                  key: 'verification',
                  className: 'meta',
                  'data-cv-prepare-verified': true,
                },
                t(
                  result.ownerSave.proposalRetained
                    ? result.reviewKind === 'workplace'
                      ? 'cvWorkplace.retained'
                      : 'cvPrepare.retained'
                    : 'cvPrepare.ownerEdits'
                )
              )
            : null,
          result.code
            ? el('p', { key: 'code', className: 'meta' }, result.code)
            : null,
        ]
      )
    : null;

export const CvPreparation = ({
  state,
  review,
  idle,
  readOnly,
  evidenceHeld,
  application,
  workplaceQueued,
  t,
}) => {
  const [limit, setLimit] = React.useState(10);
  const [observeSave, setObserveSave] = React.useState(false);
  const [useDedicatedEditor, setUseDedicatedEditor] = React.useState(false);
  const [refreshScope, setRefreshScope] = React.useState(null);
  const openEditor =
    (useDedicatedEditor || Boolean(application)) &&
    state.browserSlot !== HH_ALIAS_EDITOR_SLOT;
  const watchingSave = observeSave || openEditor;
  const editor = {
    openEditor,
    observeSave: watchingSave,
    ...(application && { reviewKind: 'application-bilingual', application }),
    ...(watchingSave &&
      (application
        ? sameCvReviewApplication(refreshScope, application)
        : !review?.applicationExport &&
          refreshScope === review?.fingerprint) && {
        refreshAfterSave: true,
      }),
  };
  const saved =
    review?.status === 'reviewed' &&
    (!review.application ||
      sameCvReviewApplication(review.application, application));
  const changes = saved
    ? review.report.changes.filter(
        (change) =>
          review.selected.includes(change.id) &&
          (!application ||
            (openEditor &&
              applicationBilingualChange(
                review,
                change,
                application.resumeAliases
              )))
      )
    : [];
  const cancellation = cancelledPreparation(state);
  const result = cancellation ? null : state.preparation;
  const queueHeld = !application && workplaceQueued && changes.length > 0;
  const editable = idle && !readOnly && !queueHeld;
  return el(
    'section',
    {
      className: 'col',
      'data-cv-preparation': true,
      style: { minWidth: 0, overflowWrap: 'anywhere' },
    },
    [
      el('h4', { key: 'title' }, t('cvPrepare.title')),
      queueHeld
        ? el(
            'p',
            {
              key: 'workplace-queue',
              role: 'status',
              'data-cv-prepare-queue-held': true,
            },
            t('cvPrepare.workplacePending')
          )
        : null,
      application
        ? el(
            'p',
            {
              key: 'application',
              className: 'meta',
              'data-cv-prepare-application': true,
            },
            t(
              changes.length
                ? 'cvPrepare.applicationHint'
                : 'cvPrepare.applicationUnavailable'
            )
          )
        : null,
      !application &&
      (!changes.length || changes.some((change) => change.field === 'about'))
        ? el(
            'p',
            { key: 'hint', className: 'meta' },
            t(openEditor ? 'cvPrepare.dedicatedHint' : 'cvPrepare.hint')
          )
        : null,
      changes.some((change) => change.field !== 'about')
        ? el(
            'p',
            { key: 'workplace-hint', className: 'meta' },
            t('cvPrepare.workplaceHint')
          )
        : null,
      changes.length || application
        ? null
        : el('p', { key: 'none' }, t('cvPrepare.choose')),
      !application &&
      changes.length &&
      state.browserSlot !== HH_ALIAS_EDITOR_SLOT
        ? el('label', { key: 'dedicated-editor', className: 'row' }, [
            el('input', {
              key: 'checkbox',
              type: 'checkbox',
              checked: openEditor,
              disabled: !editable || !state.ready,
              'data-cv-prepare-open-editor': true,
              onChange: (event) => setUseDedicatedEditor(event.target.checked),
            }),
            el('span', { key: 'label' }, t('application.aliasOpenEditor')),
          ])
        : null,
      changes.length
        ? el('label', { key: 'observe', className: 'row' }, [
            el('input', {
              key: 'checkbox',
              type: 'checkbox',
              checked: editor.observeSave,
              disabled: !editable || !state.ready || openEditor,
              'data-cv-prepare-observe-save': true,
              onChange: (event) => setObserveSave(event.target.checked),
            }),
            el('span', { key: 'label' }, t('cvPrepare.observeSave')),
          ])
        : null,
      editor.observeSave &&
      changes.length &&
      (application || !review?.applicationExport)
        ? el('label', { key: 'refresh-after-save' }, [
            el('input', {
              key: 'checkbox',
              type: 'checkbox',
              checked: Boolean(editor.refreshAfterSave),
              disabled: !editable || !state.ready,
              'data-cv-prepare-refresh-after-save': true,
              onChange: (event) =>
                setRefreshScope(
                  event.target.checked
                    ? (application ?? review.fingerprint)
                    : null
                ),
            }),
            el('span', { key: 'label' }, t('cvPrepare.refreshAfterSave')),
          ])
        : null,
      el('div', { key: 'actions', className: 'row' }, [
        ...changes
          .filter((change) => change.field === 'about')
          .flatMap((change) => [
            el(
              'button',
              {
                key: change.id,
                type: 'button',
                disabled: !editable || !state.ready || evidenceHeld,
                onClick: () => state.prepare(review, change, editor),
                'data-cv-prepare-change': change.id,
              },
              `${t('cvPrepare.prepare')} · ${change.language.toUpperCase()}`
            ),
            editor.observeSave
              ? el(
                  'button',
                  {
                    key: `observe:${change.id}`,
                    type: 'button',
                    disabled: !editable || !state.ready,
                    onClick: () =>
                      state.prepare(review, change, {
                        ...editor,
                        observeExisting: true,
                      }),
                    'data-cv-observe-existing': change.id,
                  },
                  `${t('cvPrepare.observeExisting')} · ${change.language.toUpperCase()}`
                )
              : null,
          ]),
        el(
          'button',
          {
            key: 'reload',
            type: 'button',
            disabled: !idle,
            onClick: state.reload,
            'data-cv-prepare-reload': true,
          },
          t('cvPrepare.reload')
        ),
        state.canCancel
          ? el(
              'button',
              {
                key: 'cancel',
                type: 'button',
                disabled: !idle,
                onClick: state.cancel,
                'data-cv-prepare-cancel': true,
              },
              t(
                result?.observeSave
                  ? 'cvPrepare.stopObservation'
                  : 'cvPrepare.cancel'
              )
            )
          : null,
      ]),
      ...changes
        .filter((change) => change.field !== 'about')
        .slice(0, limit)
        .map((change) =>
          el(WorkplacePreparation, {
            key: `${review.fingerprint}:${change.id}`,
            change,
            review,
            state,
            editor,
            idle: editable,
            evidenceHeld,
            t,
          })
        ),
      changes.filter((change) => change.field !== 'about').length > limit
        ? el(
            'button',
            {
              key: 'more',
              type: 'button',
              onClick: () => setLimit(limit + 10),
            },
            t('cvTechnology.moreChanges')
          )
        : null,
      !state.ready && !result?.observeSave
        ? el('p', { key: 'recovery', role: 'status' }, t('cvPrepare.recovery'))
        : null,
      state.canCancel && !result?.observeSave
        ? el('p', { key: 'cancel-hint' }, t('cvPrepare.cancelHint'))
        : null,
      state.pendingId && state.pendingId !== result?.requestId
        ? el('p', { key: 'pending', className: 'meta' }, state.pendingId)
        : null,
      cancellation
        ? el(
            'div',
            {
              key: 'cancelled',
              role: 'status',
              'data-cv-prepare-cancelled': cancellation.requestId,
              'data-cv-preparation-state': 'cancelled',
              'data-cv-preparation-request': cancellation.requestId,
            },
            [
              el('p', { key: 'text' }, t('cvPrepare.cancelled')),
              el(
                'p',
                { key: 'identity', className: 'meta' },
                `${cancellation.requestId} · ${cancellation.updatedAt}`
              ),
            ]
          )
        : null,
      el(PreparationReceipt, { key: 'receipt', result, t }),
    ]
  );
};

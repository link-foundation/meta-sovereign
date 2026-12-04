import React, { useState } from 'react';
import { CvChangeText } from './cv-technology-view.js';
import { PreparationReceipt } from './cv-prepare-panel.js';
import { browserName } from '../browser/policy.js';
import { HH_ALIAS_EDITOR_SLOT } from '../jobs/cv-prepare-record.js';

const el = React.createElement;
const action = (key, label, onClick, disabled) =>
  el(
    'button',
    {
      key,
      type: 'button',
      onClick,
      disabled,
      'data-application-alias-action': key,
    },
    label
  );

const AliasReviewStatus = ({ state, t }) => {
  if (state.loading) {
    return el('p', { role: 'status' }, t('application.working'));
  }
  if (state.error) {
    return el(
      'p',
      { role: 'alert' },
      `${t('application.failed')} (${state.error})`
    );
  }
  return state.review === null
    ? el('p', { role: 'status' }, t('application.aliasNoAboutChange'))
    : null;
};

const separateEditor = (slot, browserSlot) => {
  try {
    return browserName(slot) !== browserSlot;
  } catch {
    return false;
  }
};

const AboutDraft = ({
  review,
  active,
  browserSlot,
  prepare,
  canPrepare,
  t,
}) => {
  const [slot, setSlot] = useState('');
  const separate = separateEditor(slot, browserSlot);
  return el(React.Fragment, null, [
    el(CvChangeText, { key: 'text', change: review.change, t }),
    el('label', { key: 'editor', className: 'chat-form-field' }, [
      el('span', { key: 'label' }, t('application.aliasEditorSlot')),
      el('input', {
        key: 'input',
        type: 'text',
        value: slot,
        maxLength: 64,
        spellCheck: false,
        autoCapitalize: 'none',
        disabled: !canPrepare,
        'data-application-alias-editor-slot': true,
        'aria-invalid': Boolean(slot) && !separate,
        onChange: (event) => setSlot(event.target.value),
      }),
    ]),
    active
      ? el(
          'p',
          { key: 'close', className: 'meta' },
          t('application.aliasCloseFirst')
        )
      : null,
    action(
      'prepare',
      t('application.aliasPrepare'),
      () => prepare(review, { editorBrowserSlot: slot || undefined }),
      !canPrepare || (active ? !separate : Boolean(slot) && !separate)
    ),
    action(
      'open-editor',
      t('application.aliasOpenEditor'),
      () => prepare(review, { openEditor: true }),
      !canPrepare || browserSlot === HH_ALIAS_EDITOR_SLOT
    ),
    action(
      'observe-existing',
      t('cvPrepare.observeExisting'),
      () =>
        prepare(review, {
          observeExisting: true,
          ...(slot ? { editorBrowserSlot: slot } : { openEditor: true }),
        }),
      !canPrepare || (slot ? !separate : browserSlot === HH_ALIAS_EDITOR_SLOT)
    ),
  ]);
};

export const ApplicationAliasReview = ({
  api,
  receipt,
  preparation,
  idle,
  t,
}) => {
  const [state, setState] = useState({});
  const { url, requestId, browserSlot, resumeAliases } = receipt;
  if (
    !preparation ||
    receipt.testMode ||
    !receipt.collectVacancies ||
    resumeAliases?.state !== 'review'
  ) {
    return null;
  }
  const load = async () => {
    setState({ loading: true });
    try {
      setState(
        await api.vacancyApplicationAliasReview(
          { url, requestId, browserSlot },
          resumeAliases
        )
      );
    } catch (error) {
      setState({ error: error.message });
    }
  };
  const existing = preparation.preparation;
  const result =
    existing?.applicationRequestId === requestId &&
    existing.applicationUrl === url
      ? existing
      : null;
  const canPrepare = idle && preparation.ready;
  return el(
    'div',
    { className: 'col', 'data-application-alias-review': true },
    [
      action(
        'review',
        t('application.aliasReview'),
        load,
        !idle || state.loading
      ),
      el(AliasReviewStatus, { key: 'status', state, t }),
      state.review && !result?.providerSaved
        ? el(AboutDraft, {
            key: 'diff',
            review: state.review,
            active: receipt.active,
            browserSlot,
            prepare: preparation.prepareApplicationAliases,
            canPrepare,
            t,
          })
        : null,
      el(PreparationReceipt, { key: 'receipt', result, t }),
      result && preparation.canCancel
        ? action(
            'stop',
            t('cvPrepare.stopObservation'),
            preparation.cancel,
            !idle
          )
        : null,
    ]
  );
};

import React, { useState } from 'react';
import { CvChangeText } from './cv-technology-view.js';
import { PreparationReceipt } from './cv-prepare-panel.js';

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

const AboutDraft = ({ review, active, prepare, canPrepare, t }) =>
  el(React.Fragment, null, [
    el(CvChangeText, { key: 'text', change: review.change, t }),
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
      () => prepare(review),
      !canPrepare
    ),
  ]);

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
  const canPrepare = idle && !receipt.active && preparation.ready;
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

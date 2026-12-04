import React from 'react';
import { CvTechnologyPlanView } from './cv-technology-view.js';
import { CvPreparation } from './cv-prepare-panel.js';
import { canStartResumeExport } from './resume-exports.js';
import { applicationOwnsBatchReview } from './application-session.js';
import { sameCvReviewApplication } from '../jobs/cv-technology-result.js';

const el = React.createElement;
const exportKey = ({ exportId, hash }) => `${exportId}:${hash}`;
const languageChoices = ['ru', 'en'];

const useReviewEvidence = (check, browserSlot, fingerprint) => {
  const [result, setResult] = React.useState(null);
  React.useEffect(() => {
    if (!check || !fingerprint) {
      return;
    }
    const document = globalThis.document;
    let active = true;
    let pending = false;
    let recheck = false;
    let done = false;
    let timer;
    setResult(null);
    const poll = async () => {
      if (!active || done || document.visibilityState === 'hidden') {
        return;
      }
      if (pending) {
        recheck = true;
        return;
      }
      globalThis.clearTimeout(timer);
      pending = true;
      try {
        const { state, refreshAfter } = await check({
          browserSlot,
          fingerprint,
        });
        if (active) {
          done = state !== 'current';
          setResult((previous) =>
            previous?.state === state &&
            previous.refreshAfter === refreshAfter &&
            previous.browserSlot === browserSlot &&
            previous.fingerprint === fingerprint
              ? previous
              : { browserSlot, fingerprint, state, refreshAfter }
          );
        }
      } catch {
        if (active) {
          setResult(null);
        }
      } finally {
        pending = false;
        if (active && !done) {
          timer = globalThis.setTimeout(poll, recheck ? 0 : 30_000);
          recheck = false;
        }
      }
    };
    void poll();
    document.addEventListener('visibilitychange', poll);
    return () => {
      active = false;
      globalThis.clearTimeout(timer);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [check, browserSlot, fingerprint]);
  return result?.browserSlot === browserSlot &&
    result?.fingerprint === fingerprint
    ? result
    : null;
};

const selectableExports = (
  { cvTechnology: review, resumeExports, values },
  refresh
) => {
  const refreshAfter = Date.parse(refresh);
  const needsRefresh = Boolean(refresh);
  const pair = review.review?.sources;
  const exports = (resumeExports?.exports ?? []).filter(
    (item) =>
      item.browserSlot === values.browserSlot &&
      (!needsRefresh ||
        !pair.some(({ identity }) => identity.hash === item.hash) ||
        Date.parse(item.capturedAt) > refreshAfter)
  );
  const fresh = (identity) =>
    exports.find(
      (item) =>
        item.hash === identity.hash && item.language === identity.language
    );
  const chosen = languageChoices.map((language) => {
    const choice = review.choices[language];
    const explicit = exports.find(
      (item) => item.language === language && exportKey(item) === choice
    );
    const source =
      needsRefresh &&
      pair.find(({ identity }) => identity.language === language);
    return explicit ?? (source ? fresh(source.identity) : undefined);
  });
  return {
    exports,
    chosen,
    pair,
    needsRefresh,
    showRefresh: needsRefresh && !pair.every(({ identity }) => fresh(identity)),
  };
};

export const CvTechnologyReview = ({ state, t }) => {
  const review = state.cvTechnology;
  const idle = !state.busy;
  const application = state.application?.receipt;
  const batch = state.application?.batch?.receipt;
  const pausedBatch =
    state.busy === 'application-batch' &&
    batch?.batch?.paused &&
    applicationOwnsBatchReview(batch, application);
  const canEditDuringApplication =
    (state.busy === 'application-owned' || pausedBatch) &&
    application?.active &&
    application.browserSlot === state.values.browserSlot &&
    !application.testMode &&
    application.collectVacancies &&
    application.resumeAliases?.state === 'review';
  const applicationScope = canEditDuringApplication
    ? { url: application.url, requestId: application.requestId }
    : undefined;
  const exportJob = state.resumeExports?.job;
  const refreshResult = exportJob?.reviewRefresh;
  const replanned = Boolean(
    exportJob &&
    review.review?.status === 'draft' &&
    review.review.applicationExport === exportJob.requestId
  );
  const saved = review.preparation?.preparation;
  const scopedSave =
    saved?.reviewKind === 'application-bilingual' &&
    saved.providerSaved &&
    saved.applicationRequestId === application?.requestId &&
    saved.applicationUrl === application?.url;
  const standaloneSave =
    saved?.providerSaved &&
    saved.reviewKind === undefined &&
    (saved.fingerprint === review.review?.fingerprint ||
      saved.fingerprint === review.review?.replannedFrom ||
      (saved.refreshExportId &&
        saved.refreshExportId === exportJob?.requestId));
  const queuedExport = (scopedSave || standaloneSave) && saved.refreshExport;
  const applicationExport =
    canEditDuringApplication &&
    (!pausedBatch || scopedSave) &&
    refreshResult?.state === 'rebuilt' &&
    refreshResult.applicationRequestId === application.requestId &&
    (replanned || refreshResult.fingerprint === review.review?.fingerprint) &&
    review.review?.status === 'draft'
      ? exportJob.requestId
      : undefined;
  const reviewer = review.review?.application;
  const scopedReview = Boolean(reviewer || review.review?.applicationExport);
  const standalone = review.review && !scopedReview;
  const evidenceResult = useReviewEvidence(
    review.checkEvidence,
    state.values.browserSlot,
    (standalone ||
      applicationExport ||
      (review.review?.report.complete &&
        applicationScope &&
        sameCvReviewApplication(reviewer, applicationScope))) &&
      !review.refreshAfter
      ? review.review.fingerprint
      : undefined
  );
  const evidence = evidenceResult?.state ?? null;
  const { exports, chosen, pair, needsRefresh, showRefresh } =
    selectableExports(
      state,
      review.refreshAfter ?? evidenceResult?.refreshAfter
    );
  const showRefreshResult =
    refreshResult?.state === 'rebuilt'
      ? replanned || refreshResult.fingerprint === review.review?.fingerprint
      : refreshResult && needsRefresh;
  const original = application?.resumeAliases?.resume;
  const canDraft =
    applicationScope &&
    state.technology.catalog?.revision ===
      application.resumeAliases.catalogRevision &&
    chosen.some(
      (item) =>
        item?.hash === original?.hash && item?.exportId === original?.exportId
    );
  const heldByEvidence = evidence !== null && evidence !== 'current';
  const exporting = state.resumeExports?.job?.state === 'running';
  const approvalScope = reviewer
    ? review.review.status === 'draft' &&
      applicationScope &&
      sameCvReviewApplication(reviewer, applicationScope)
      ? { application: applicationScope }
      : undefined
    : applicationExport
      ? { applicationExport }
      : undefined;
  const canRefresh =
    canStartResumeExport(state) && review.preparation?.ready && !exporting;
  const applicationPreparation =
    canEditDuringApplication &&
    scopedSave &&
    saved.fingerprint === review.review?.fingerprint
      ? saved.requestId
      : undefined;
  const canRebuild =
    canRefresh ||
    (applicationPreparation &&
      canStartResumeExport(state, canEditDuringApplication) &&
      review.preparation.ready &&
      !exporting);
  return el(
    'section',
    {
      className: 'col',
      'data-cv-technology-review': true,
      'data-cv-technology-evidence': evidence,
      'aria-label': t('cvTechnology.title'),
    },
    [
      el('h3', { key: 'title' }, t('cvTechnology.title')),
      el('p', { key: 'hint', className: 'meta' }, t('cvTechnology.hint')),
      heldByEvidence && !needsRefresh
        ? el(
            'p',
            {
              key: 'evidence-status',
              role: 'status',
              'data-cv-technology-evidence-notice': evidence,
            },
            t(`cvTechnology.evidence.${evidence}`)
          )
        : null,
      needsRefresh
        ? el(
            'p',
            {
              key: 'refresh-hint',
              role: 'status',
              'data-cv-technology-refresh-required': true,
            },
            t(
              showRefresh
                ? 'cvTechnology.refreshRequired'
                : 'cvTechnology.refreshReady'
            )
          )
        : null,
      showRefreshResult && !heldByEvidence
        ? el(
            'p',
            {
              key: 'refresh-result',
              role: 'status',
              'data-cv-technology-refresh-result': refreshResult.state,
            },
            refreshResult.state === 'rebuilt'
              ? t('cvTechnology.refreshRebuilt')
              : `${t('cvTechnology.refreshFailed')} (${refreshResult.code})`
          )
        : null,
      queuedExport?.state === 'starting' || queuedExport?.state === 'failed'
        ? el(
            'p',
            { key: 'queued-export-status', role: 'status' },
            queuedExport.state === 'starting'
              ? t('cvPrepare.refreshStarting')
              : `${t('cvTechnology.refreshFailed')} (${queuedExport.code})`
          )
        : null,
      (queuedExport?.state === 'started' ||
        queuedExport?.state === 'interrupted') &&
      saved.refreshExportId !== exportJob?.requestId
        ? el(
            'button',
            {
              key: 'queued-export-receipt',
              type: 'button',
              disabled: (!idle && !canEditDuringApplication) || exporting,
              'data-cv-technology-action': 'refresh-receipt',
              onClick: () =>
                state.resumeExports.openReceipt(saved.refreshExportId),
            },
            t('cvPrepare.refreshReceipt')
          )
        : null,
      ...languageChoices.map((language, index) =>
        el('label', { key: language, className: 'chat-form-field' }, [
          el('span', { key: 'title' }, t(`cvTechnology.${language}`)),
          el(
            'select',
            {
              key: 'select',
              value: chosen[index] ? exportKey(chosen[index]) : '',
              disabled: !idle && !canEditDuringApplication,
              onChange: (event) => review.choose(language, event.target.value),
              'data-cv-technology-export': language,
            },
            [
              el('option', { key: 'none', value: '' }, t('technology.choose')),
              ...exports
                .filter((item) => item.language === language)
                .map((item) =>
                  el(
                    'option',
                    {
                      key: exportKey(item),
                      value: exportKey(item),
                    },
                    `${item.title} · ${item.hash} · ${item.exportId}`
                  )
                ),
            ]
          ),
        ])
      ),
      el('div', { key: 'actions', className: 'row' }, [
        showRefresh
          ? el(
              'button',
              {
                key: 'refresh',
                type: 'button',
                disabled: !canRefresh,
                onClick: () => state.resumeExports.refreshPair(pair),
                'data-cv-technology-action': 'refresh',
              },
              t('cvTechnology.refreshPair')
            )
          : null,
        needsRefresh && (showRefresh || applicationPreparation)
          ? el(
              'button',
              {
                key: 'refresh-rebuild',
                type: 'button',
                disabled: !canRebuild || state.technology.dirty,
                onClick: () =>
                  state.resumeExports.refreshPair(
                    pair,
                    review.review.fingerprint,
                    applicationPreparation
                  ),
                'data-cv-technology-action': 'refresh-rebuild',
              },
              t('cvTechnology.refreshRebuild')
            )
          : null,
        !needsRefresh &&
        (applicationExport || (standalone && evidence === 'stale'))
          ? el(
              'button',
              {
                key: 'replan',
                type: 'button',
                disabled:
                  state.technology.dirty ||
                  evidence === 'superseded' ||
                  (!applicationExport && !idle),
                onClick: () => review.replan(applicationExport),
                'data-cv-technology-action': 'replan',
              },
              t('cvTechnology.replan')
            )
          : null,
        el(
          'button',
          {
            key: 'generate',
            type: 'button',
            disabled:
              (!idle && !canDraft) ||
              (needsRefresh && exporting) ||
              !state.technology.catalog ||
              state.technology.dirty ||
              chosen.some((item) => !item),
            onClick: () => review.generate(chosen, applicationScope),
            'data-cv-technology-action': 'generate',
          },
          t('cvTechnology.generate')
        ),
        el(
          'button',
          {
            key: 'reload',
            type: 'button',
            disabled: !idle && evidence !== 'superseded',
            onClick: review.reload,
            'data-cv-technology-action': 'reload',
          },
          t('cvTechnology.reload')
        ),
      ]),
      review.loadError
        ? el('p', { key: 'error', role: 'status' }, t('cvTechnology.loadError'))
        : null,
      review.review
        ? el(CvTechnologyPlanView, {
            key: review.review.fingerprint,
            state: review,
            catalog: state.technology.catalog,
            approvalScope,
            coverageCurrent:
              evidence === 'current' &&
              !needsRefresh &&
              !state.technology.dirty &&
              review.review.catalog.revision ===
                state.technology.catalog?.revision,
            idle:
              ((idle && !scopedReview) || Boolean(approvalScope)) &&
              !needsRefresh &&
              !heldByEvidence &&
              !state.technology.dirty,
            t,
          })
        : null,
      review.preparation
        ? el(CvPreparation, {
            key: 'preparation',
            state: review.preparation,
            review: review.review,
            idle: (idle || canEditDuringApplication) && !state.technology.dirty,
            application: canEditDuringApplication ? application : null,
            workplaceQueued: state.cvWorkplace?.queue?.items.some(
              (item) => item.status === 'pending'
            ),
            readOnly: needsRefresh,
            evidenceHeld: standalone && heldByEvidence,
            t,
          })
        : null,
    ]
  );
};

import { createHash } from 'node:crypto';
import { clearInterval, setInterval } from 'node:timers';
import { browserName } from '../browser/policy.js';
import { cvPreparationActive } from './cv-prepare-record.js';

const defaultInterval = 30_000;

export const configuredCvAliasAudit = (
  options,
  environmentSlot,
  environmentWorkplaces,
  environmentAliases
) => {
  const config =
    options === undefined && environmentSlot
      ? {
          browserSlot: environmentSlot,
          prepareWorkplaces: environmentWorkplaces === 'true',
          prepareAliases: environmentAliases === 'true',
        }
      : options;
  if (config === undefined || config === null) {
    return null;
  }
  const browserSlot = browserName(config.browserSlot);
  const everyMs = config.everyMs ?? defaultInterval;
  if (!Number.isSafeInteger(everyMs) || everyMs < 1 || everyMs > 600_000) {
    throw new RangeError('Invalid CV alias audit interval');
  }
  for (const setting of ['prepareWorkplaces', 'prepareAliases']) {
    if (config[setting] !== undefined && typeof config[setting] !== 'boolean') {
      throw new TypeError(`Invalid CV maintenance setting: ${setting}`);
    }
  }
  return {
    browserSlot,
    everyMs,
    prepareWorkplaces: config.prepareWorkplaces === true,
    prepareAliases: config.prepareAliases === true,
  };
};

const aliasPreparationId = (fingerprint) => `cv-alias-${fingerprint}`;
const aliasObservationId = (fingerprint) => `cv-alias-observe-${fingerprint}`;
const aliasExportId = (fingerprint) => `cv-alias-export-${fingerprint}`;
const ownerObservationId = (requestId) =>
  `cv-alias-owner-observe-${createHash('sha256').update(requestId).digest('hex')}`;
const aliasRecord = (record) => record?.recordId ?? record?.resolvedRecordId;
const canObserveAlias = (record) =>
  record.changeId.endsWith(':about') || Boolean(aliasRecord(record));

const interruptedOwnerAlias = (record, review) =>
  record?.fingerprint === review.fingerprint &&
  record.requestId !== aliasPreparationId(review.fingerprint) &&
  record.requestId !== aliasObservationId(review.fingerprint) &&
  record.reviewKind === undefined &&
  review.selected.includes(record.changeId) &&
  canObserveAlias(record) &&
  Boolean(record.hash && record.refreshExportId) &&
  record.openEditor &&
  record.observeSave &&
  !record.observeExisting &&
  record.state === 'interrupted' &&
  !record.providerSaved;

// Match only this worker's original request and leave its receipt intact.
const interruptedAlias = (record, requestId, fingerprint, changeId, exportId) =>
  record?.requestId === requestId &&
  record.fingerprint === fingerprint &&
  record.changeId === changeId &&
  canObserveAlias(record) &&
  record.refreshExportId === exportId &&
  record.openEditor &&
  record.observeSave &&
  !record.observeExisting &&
  record.state === 'interrupted' &&
  !record.providerSaved;

const aliasAdmission = (review, latest, evidence) => {
  const { fingerprint } = review;
  if (interruptedOwnerAlias(latest, review)) {
    const recordId = aliasRecord(latest);
    return {
      changeId: latest.changeId,
      requestId: ownerObservationId(latest.requestId),
      refreshExportId: latest.refreshExportId,
      observeExisting: true,
      ...(recordId && { recordId }),
    };
  }
  const changeId =
    ['en:about', 'ru:about'].find((id) => review.selected.includes(id)) ??
    review.selected.find((id) => id.includes(':jobs.'));
  if (!changeId) {
    return null;
  }
  if (
    !changeId.endsWith(':about') &&
    latest?.state === 'interrupted' &&
    latest.fingerprint !== fingerprint
  ) {
    return null;
  }
  const preparationId = aliasPreparationId(fingerprint);
  const refreshExportId = aliasExportId(fingerprint);
  const recover = interruptedAlias(
    latest,
    preparationId,
    fingerprint,
    changeId,
    refreshExportId
  );
  if (
    !recover &&
    (latest?.fingerprint === fingerprint || evidence !== 'current')
  ) {
    return null;
  }
  const recordId = recover ? aliasRecord(latest) : undefined;
  return {
    changeId,
    requestId: recover ? aliasObservationId(fingerprint) : preparationId,
    refreshExportId,
    ...(recover && { observeExisting: true }),
    ...(recordId && { recordId }),
  };
};

const prepareSelectedAlias = async ({
  service,
  browserSlot,
  review,
  evidence,
  latest,
  active,
}) => {
  const admission = aliasAdmission(review, latest, evidence);
  if (!admission) {
    return false;
  }
  const { preparation } = await service['cv-prepare-status']({
    browserSlot,
    requestId: admission.requestId,
  });
  if (preparation || !active()) {
    return (
      Boolean(admission.observeExisting) &&
      cvPreparationActive(preparation?.state)
    );
  }
  await service['cv-prepare'](
    {
      browserSlot,
      fingerprint: review.fingerprint,
      ...admission,
      openEditor: true,
      observeSave: true,
    },
    active
  );
  return true;
};

const holdAliasReview = async ({
  service,
  browserSlot,
  review,
  evidence,
  prepareAliases,
  active,
}) => {
  if (
    review.status !== 'reviewed' ||
    (!prepareAliases && evidence === 'current')
  ) {
    return false;
  }
  const { preparation: latest } = await service['cv-prepare-status']({
    browserSlot,
  });
  if (
    cvPreparationActive(latest?.state) ||
    latest?.refreshExport?.state === 'starting'
  ) {
    return latest.fingerprint === review.fingerprint;
  }
  return (
    prepareAliases &&
    prepareSelectedAlias({
      service,
      browserSlot,
      review,
      evidence,
      latest,
      active,
    })
  );
};

const recoverSavedAlias = async ({
  service,
  review,
  browserSlot,
  active,
  prepareAliases,
}) => {
  if (!prepareAliases || review.status !== 'reviewed' || !active()) {
    return;
  }
  const { fingerprint } = review;
  const scheduledIds = [
    aliasPreparationId(fingerprint),
    aliasObservationId(fingerprint),
  ];
  // The slot also has explicitly armed requests with owner-supplied IDs.
  for (const requestId of [undefined, ...scheduledIds]) {
    const { preparation } = await service['cv-prepare-status']({
      browserSlot,
      requestId,
    });
    if (!active()) {
      return;
    }
    if (
      preparation?.fingerprint === fingerprint &&
      (!scheduledIds.includes(preparation.requestId) ||
        preparation.refreshExportId === aliasExportId(fingerprint)) &&
      review.selected.includes(preparation.changeId) &&
      preparation.refreshExport?.state === 'interrupted' &&
      (await service.resumeCvAliasRefresh(
        { browserSlot, requestId: preparation.requestId, fingerprint },
        active
      ))
    ) {
      return;
    }
  }
};

const auditEvidence = async ({
  browserSlot,
  prepareWorkplaces,
  prepareAliases,
  getService,
  active,
}) => {
  if (!active()) {
    return;
  }
  const service = getService();
  if (
    prepareWorkplaces &&
    (await service.maintainCvWorkplaceQueue({ browserSlot, active }))
  ) {
    return;
  }
  if (!active()) {
    return;
  }
  const { review, refreshAfter } = await service['technology-review-stored']({
    browserSlot,
  });
  if (!review || review.application || review.applicationExport) {
    return;
  }
  if (refreshAfter) {
    await recoverSavedAlias({
      service,
      review,
      browserSlot,
      active,
      prepareAliases,
    });
    return;
  }
  const input = { browserSlot, fingerprint: review.fingerprint };
  const evidence = await service['technology-review-evidence'](input);
  if (!active() || evidence.state === 'superseded') {
    return;
  }
  if (evidence.refreshAfter) {
    await recoverSavedAlias({
      service,
      review,
      browserSlot,
      active,
      prepareAliases,
    });
    return;
  }
  const hold = await holdAliasReview({
    service,
    browserSlot,
    review,
    evidence: evidence.state,
    prepareAliases,
    active,
  });
  if (evidence.state === 'stale' && !hold && active()) {
    await service['technology-review-replan'](input);
  }
};

export const cvAliasAuditFor = ({
  config,
  getService,
  allowed,
  log,
  later,
}) => {
  if (!config) {
    return null;
  }
  let stopped = false;
  let timer;
  let pending;
  const active = () => !stopped && allowed();
  const tick = () => {
    if (pending || !active()) {
      return;
    }
    pending = auditEvidence({ ...config, getService, active })
      .catch((error) => {
        if (
          active() &&
          ![
            'jobs-busy',
            'jobs-cv-busy',
            'jobs-cv-workplace-pending',
            'jobs-technology-conflict',
            'jobs-technology-cv-refresh',
          ].includes(error.code)
        ) {
          log?.({ level: 'warn', event: 'cv_alias_audit_failed' });
        }
      })
      .finally(() => {
        pending = null;
      });
  };
  later.push(() => {
    tick();
    timer = setInterval(tick, config.everyMs);
    timer.unref?.();
  });
  return {
    stop: () => {
      stopped = true;
      clearInterval(timer);
      return pending;
    },
  };
};

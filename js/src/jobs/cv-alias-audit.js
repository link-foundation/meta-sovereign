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

const prepareSelectedAlias = async (service, browserSlot, review, active) => {
  if (review.status !== 'reviewed') {
    return;
  }
  const changeId = ['en:about', 'ru:about'].find((id) =>
    review.selected.includes(id)
  );
  if (!changeId) {
    return;
  }
  const { fingerprint } = review;
  const requestId = `cv-alias-${fingerprint}`;
  const read = service['cv-prepare-status'];
  const { preparation: latest } = await read({ browserSlot });
  if (
    latest?.fingerprint === fingerprint ||
    cvPreparationActive(latest?.state) ||
    latest?.refreshExport?.state === 'starting'
  ) {
    return;
  }
  const { preparation } = await read({ browserSlot, requestId });
  if (!preparation && active()) {
    await service['cv-prepare']({
      browserSlot,
      fingerprint,
      changeId,
      requestId,
      refreshExportId: `cv-alias-export-${fingerprint}`,
      openEditor: true,
      observeSave: true,
    });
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
  if (
    !review ||
    review.application ||
    review.applicationExport ||
    refreshAfter
  ) {
    return;
  }
  const input = { browserSlot, fingerprint: review.fingerprint };
  const evidence = await service['technology-review-evidence'](input);
  if (evidence.state === 'stale' && active()) {
    await service['technology-review-replan'](input);
  } else if (evidence.state === 'current' && prepareAliases && active()) {
    await prepareSelectedAlias(service, browserSlot, review, active);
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

import { clearInterval, setInterval } from 'node:timers';
import { browserName } from '../browser/policy.js';

const defaultInterval = 30_000;

export const configuredCvAliasAudit = (
  options,
  environmentSlot,
  environmentWorkplaces
) => {
  const config =
    options === undefined && environmentSlot
      ? {
          browserSlot: environmentSlot,
          prepareWorkplaces: environmentWorkplaces === 'true',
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
  if (
    config.prepareWorkplaces !== undefined &&
    typeof config.prepareWorkplaces !== 'boolean'
  ) {
    throw new TypeError('Invalid CV workplace maintenance setting');
  }
  return {
    browserSlot,
    everyMs,
    prepareWorkplaces: config.prepareWorkplaces === true,
  };
};

const auditEvidence = async ({
  browserSlot,
  prepareWorkplaces,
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

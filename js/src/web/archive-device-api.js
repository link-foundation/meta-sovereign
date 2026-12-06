import { DEVICE_TRANSFER_SOURCE } from '../sources/archive/device-transfer.js';
import { RECOVERY_UPLOAD_SOURCE } from '../storage/recovery-formats.js';

const receiver = ({ ensure, enabled, announceLocked }, options) => {
  const { source, capability, statuses } = options;
  const path = `/api/archive/upload?source=${source}`;

  const request = async ({ origin, requests }, init) => {
    const url = new URL(path, origin).href;
    const response = await requests
      .request(url, { ...init, redirect: 'error' }, { json: true })
      .then(announceLocked)
      .catch(() => null);
    return response && statuses.includes(response.status)
      ? response.json().catch(() => null)
      : null;
  };

  const available = async (binding, signal) => {
    const answer = await request(binding, { signal });
    return (
      !signal?.aborted &&
      enabled() &&
      answer?.ok === true &&
      answer[capability] === 1
    );
  };

  return {
    async destination(signal) {
      if (!enabled()) {
        return null;
      }
      const binding = await ensure();
      return binding.origin && (await available(binding, signal))
        ? binding.origin
        : null;
    },
    async upload(blob, expectedOrigin, signal) {
      if (!enabled() || !expectedOrigin) {
        return null;
      }
      const binding = await ensure();
      if (
        binding.origin !== expectedOrigin ||
        !(await available(binding, signal))
      ) {
        return null;
      }
      return request(binding, {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: blob,
        signal,
      });
    },
  };
};

export const createArchiveDeviceApi = (binding) => {
  const attachments = receiver(binding, {
    source: DEVICE_TRANSFER_SOURCE,
    capability: 'deviceTransfer',
    statuses: [200, 422],
  });
  const recovery = receiver(binding, {
    source: RECOVERY_UPLOAD_SOURCE,
    capability: 'recoveryRestore',
    statuses: [200, 400, 411, 507],
  });
  return {
    archiveDeviceDestination: attachments.destination,
    restoreArchiveDevice: attachments.upload,
    recoveryRestoreDestination: recovery.destination,
    async restoreRecoveryUpload(file, origin, signal) {
      const response = await recovery.upload(file, origin, signal);
      return response?.ok === false || response?.recoveryRestore === 1
        ? response
        : null;
    },
  };
};

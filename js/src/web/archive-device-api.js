import { DEVICE_TRANSFER_SOURCE } from '../sources/archive/device-transfer.js';

const transferPath = `/api/archive/upload?source=${DEVICE_TRANSFER_SOURCE}`;

const deviceRequest = async ({ origin, requests }, init, announceLocked) => {
  const url = new URL(transferPath, origin).href;
  const response = await requests
    .request(url, { ...init, redirect: 'error' }, { json: true })
    .then(announceLocked)
    .catch(() => null);
  return response && [200, 422].includes(response.status)
    ? response.json()
    : null;
};

const status = (binding, signal, announceLocked) =>
  deviceRequest(binding, { signal }, announceLocked);

export const createArchiveDeviceApi = ({
  ensure,
  enabled,
  announceLocked,
}) => ({
  async archiveDeviceDestination(signal) {
    if (!enabled()) {
      return null;
    }
    const binding = await ensure();
    if (!binding.origin) {
      return null;
    }
    const available = await status(binding, signal, announceLocked);
    return available?.ok && available.deviceTransfer === 1
      ? binding.origin
      : null;
  },
  async restoreArchiveDevice(blob, expectedOrigin, signal) {
    if (!enabled() || !expectedOrigin) {
      return null;
    }
    const binding = await ensure();
    if (binding.origin !== expectedOrigin) {
      return null;
    }
    const available = await status(binding, signal, announceLocked);
    if (signal?.aborted || !available?.ok || available.deviceTransfer !== 1) {
      return null;
    }
    return deviceRequest(
      binding,
      {
        method: 'POST',
        headers: { 'content-type': 'application/octet-stream' },
        body: blob,
        signal,
      },
      announceLocked
    );
  },
});

import { DEVICE_TRANSFER_SOURCE } from '../sources/archive/device-transfer.js';
import {
  ARCHIVE_CATALOG_ROUTE,
  catalogEncoding,
} from '../sources/archive/device-catalog.js';
import { RECOVERY_UPLOAD_SOURCE } from '../storage/recovery-formats.js';
import { httpLinoType } from './connection-prefs.js';
import { LINO_BINARY } from '../transport/lino.js';
import { ARCHIVE_CATALOG_CHANGED_EVENT } from './archive-device-placement.js';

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

const archiveCatalog = ({ ensure, enabled, announceLocked }) => {
  const request = (origin, path, init) =>
    globalThis
      .fetch(new URL(path, origin), {
        ...init,
        cache: 'no-store',
        redirect: 'error',
      })
      .then(announceLocked);
  return {
    async archiveCatalogOrigin(signal) {
      if (!enabled()) {
        return null;
      }
      const { origin } = await ensure();
      const response =
        origin &&
        (await request(origin, ARCHIVE_CATALOG_ROUTE, {
          method: 'HEAD',
          signal,
        }).catch(() => null));
      return response?.status === 204 && enabled() ? origin : null;
    },
    async openArchiveCatalog(origin, signal) {
      if (!origin || !enabled() || (await ensure()).origin !== origin) {
        return null;
      }
      const encoding = httpLinoType() === LINO_BINARY ? 'binary' : 'text';
      const response = await request(
        origin,
        `${ARCHIVE_CATALOG_ROUTE}?encoding=${encoding}`,
        { signal }
      );
      if (
        response.status !== 200 ||
        response.headers.get('content-type') !== 'application/octet-stream'
      ) {
        await response.body?.cancel().catch(() => {});
        return null;
      }
      return { body: response.body, type: catalogEncoding(encoding) };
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
    ...archiveCatalog(binding),
    // Stream the export to the server's importer, which can read the zip in place.
    async archiveUpload(source, file, options) {
      const path = `/api/archive/upload?source=${encodeURIComponent(source)}&name=${encodeURIComponent(file?.name || 'archive')}`;
      const result = await binding.uploadTo(path, file, options);
      if (result?.ok) {
        globalThis.dispatchEvent?.(
          new globalThis.Event(ARCHIVE_CATALOG_CHANGED_EVENT)
        );
      }
      return result ?? { error: 'server required for archive uploads' };
    },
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

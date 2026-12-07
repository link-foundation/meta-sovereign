import { CURRENT_SCHEMA, SCHEMA_ID } from '../storage/migrations/index.js';
import { restoreBrowserDump } from '../storage/browser-recovery-restore.js';
import { RECOVERY_FORMATS } from '../storage/recovery-formats.js';
import {
  RECOVERY_MAGIC,
  encodeRecoveryPacket,
  recoveryManifest,
  recoverySha256,
} from '../storage/recovery-packets.js';
import { syncRecords } from '../storage/sync-deletions.js';
import {
  MAX_DEVICE_FILE_BYTES,
  readDeviceDownload,
} from './device-file-download.js';
import { scopedUrl } from './telegram-account-scope.js';

export const createRecoveryFileReader =
  (ensure, announceLocked) => async (file, signal, expectedOrigin) => {
    const { origin, requests } = await ensure();
    if (!origin || (expectedOrigin && origin !== expectedOrigin)) {
      return null;
    }
    const url = new URL('/api/backups/file', origin);
    url.searchParams.set('file', file);
    return requests
      .request(
        scopedUrl(url.href),
        { signal, redirect: 'error' },
        { retry: false, json: true, body: null }
      )
      .then(announceLocked)
      .catch(() => null);
  };

const tooLarge = () =>
  Object.assign(new Error('The local recovery dump exceeds the file limit'), {
    code: 'BACKUP_SIZE',
  });

const supportsLocalRecovery = (store) =>
  typeof store[syncRecords]?.scan === 'function' &&
  typeof globalThis.crypto?.subtle?.digest === 'function';

const createLocalRecoveryDump = async (store, format, signal) => {
  if (!supportsLocalRecovery(store) || !RECOVERY_FORMATS.includes(format)) {
    throw new Error('Local recovery is unavailable');
  }
  signal.throwIfAborted();
  await store.refresh?.();
  signal.throwIfAborted();
  const createdAt = new Date().toISOString();
  const parts = [RECOVERY_MAGIC[format]];
  let bytes = parts[0].byteLength;
  const append = (part) => {
    bytes += part.byteLength;
    if (bytes > MAX_DEVICE_FILE_BYTES) {
      throw tooLarge();
    }
    parts.push(part);
  };
  append(
    encodeRecoveryPacket(
      recoveryManifest({ createdAt, schema: { version: CURRENT_SCHEMA } }),
      format
    )
  );
  let secretsExcluded = 0;
  let lines = 0;
  await store[syncRecords].scan(
    (record) => {
      if (record.id.startsWith('secret:')) {
        secretsExcluded += 1;
        return false;
      }
      return record.id !== SCHEMA_ID;
    },
    32,
    (batch) => {
      signal.throwIfAborted();
      for (const value of batch) {
        append(encodeRecoveryPacket({ kind: 'record', value }, format));
        lines += 1;
      }
    },
    (record) => record
  );
  signal.throwIfAborted();
  const body = new globalThis.Blob(parts);
  parts.length = 0;
  const sha256 = await recoverySha256(await body.arrayBuffer());
  signal.throwIfAborted();
  const end = encodeRecoveryPacket(
    { kind: 'end', lines, secretsExcluded, sha256 },
    format
  );
  if (body.size + end.byteLength > MAX_DEVICE_FILE_BYTES) {
    throw tooLarge();
  }
  const stamp = createdAt.replace(/[:.]/g, '-');
  return {
    name: `recovery-device-${stamp}.lino${format === 'binary' ? '.bin' : ''}`,
    blob: new globalThis.Blob([body, end], {
      type: 'application/octet-stream',
    }),
  };
};

export const isCopyableRecoveryFile = (file) =>
  file?.downloadable === true &&
  typeof file.file === 'string' &&
  RECOVERY_FORMATS.includes(file.format) &&
  Number.isSafeInteger(file.size) &&
  file.size > 0 &&
  file.size <= MAX_DEVICE_FILE_BYTES;

const restoreDump = async (binding, file, signal) => {
  const result = await restoreBrowserDump(binding.driver, file, {
    signal,
    maxBytes: MAX_DEVICE_FILE_BYTES,
  });
  const refreshed = await binding.store.refresh().then(
    () => true,
    () => false
  );
  return { ...result, refreshRequired: !refreshed };
};

export const createLocalRecoveryApi = (
  ensure,
  enabled,
  { recoveryFile, canReadRemote } = {}
) => {
  const eligible = ({ store }) => enabled() && supportsLocalRecovery(store);
  const available = ({ origin, store }) => !origin && eligible({ store });
  const canRestore = (binding) =>
    available(binding) && binding.driver?.revisioned;
  const copyOrigin = (binding) =>
    binding.origin &&
    eligible(binding) &&
    binding.driver?.revisioned &&
    canReadRemote?.()
      ? binding.origin
      : null;
  return {
    localRecoveryAvailable: async () => available(await ensure()),
    localRecoveryRestoreAvailable: async () =>
      canRestore(await ensure()) === true,
    recoveryCopyOrigin: async () => copyOrigin(await ensure()),
    async localRecoveryFile(format, signal) {
      const binding = await ensure();
      if (!available(binding)) {
        throw new Error('Local recovery is unavailable');
      }
      return createLocalRecoveryDump(binding.store, format, signal);
    },
    async restoreLocalRecovery(file, signal) {
      const binding = await ensure();
      if (!canRestore(binding)) {
        return null;
      }
      try {
        return await restoreDump(binding, file, signal);
      } catch (error) {
        return { ok: false, code: error?.code };
      }
    },
    async copyRecoveryToDevice(file, origin, signal) {
      const binding = await ensure();
      if (
        !origin ||
        copyOrigin(binding) !== origin ||
        !isCopyableRecoveryFile(file)
      ) {
        return null;
      }
      try {
        const response = await recoveryFile(file.file, signal, origin);
        const blob = await readDeviceDownload(response, file.size, signal);
        if ((await ensure()) !== binding || copyOrigin(binding) !== origin) {
          return null;
        }
        return await restoreDump(binding, blob, signal);
      } catch (error) {
        return { ok: false, code: error?.code };
      }
    },
  };
};

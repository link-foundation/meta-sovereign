import { merge } from '../sync/register.js';
import { snapshotRecords } from './browser-coordination.js';
import { snapshotVersion } from './browser-snapshot.js';
import { createBrowserStore } from './browser-store.js';
import { migrateBrowserStore } from './migrations/browser-runner.js';
import { CURRENT_SCHEMA, SCHEMA_ID, schemaLink } from './migrations/index.js';
import {
  RECOVERY_HEADER_BYTES,
  checkedRecoveryManifest,
  checkedRecoveryRecord,
  invalidRecoveryDump,
  readRecoveryPacket,
  recoveryFormatOfBytes,
  recoverySha256,
} from './recovery-packets.js';

const fail = (code) => Object.assign(new Error(code), { code });
const legacyDeletion = (record) =>
  record['~deleted'] === true && Object.keys(record).length === 2;

const browserRecord = (record) =>
  JSON.parse(
    JSON.stringify(record, function (key, value) {
      if (
        this[key] !== value ||
        typeof value === 'undefined' ||
        typeof value === 'bigint' ||
        (typeof value === 'number' &&
          (!Number.isFinite(value) || Object.is(value, -0)))
      ) {
        throw fail('BACKUP_BROWSER_VALUE');
      }
      return value;
    })
  );

const readDump = async (blob, signal) => {
  signal.throwIfAborted();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const format = recoveryFormatOfBytes(bytes);
  if (!format) {
    throw invalidRecoveryDump();
  }
  const links = new Map();
  let manifest;
  let lines = 0;
  for (let offset = RECOVERY_HEADER_BYTES; offset < bytes.length;) {
    signal.throwIfAborted();
    const packet = readRecoveryPacket(bytes.subarray(offset), format);
    if (!packet) {
      throw invalidRecoveryDump();
    }
    const { raw, value } = packet;
    const end = offset + raw.byteLength;
    if (!manifest) {
      manifest = checkedRecoveryManifest(value);
    } else if (value?.kind === 'end') {
      if (
        end !== bytes.length ||
        value.lines !== lines ||
        value.sha256 !== (await recoverySha256(bytes.subarray(0, offset)))
      ) {
        throw invalidRecoveryDump();
      }
      signal.throwIfAborted();
      return { manifest, links };
    } else {
      const record = checkedRecoveryRecord(value);
      lines += 1;
      if (record.id !== SCHEMA_ID) {
        // Server logs may contain multiple revisions and physical deletions.
        if (legacyDeletion(record)) {
          links.delete(record.id);
        } else {
          links.set(record.id, record);
        }
      }
    }
    offset = end;
  }
  throw invalidRecoveryDump();
};

const migrateRecords = async ({ manifest, links }) => {
  const version = manifest.schema?.version ?? 0;
  if (!Number.isSafeInteger(version) || version < 0) {
    throw invalidRecoveryDump('invalid recovery schema');
  }
  if (version > CURRENT_SCHEMA) {
    throw fail('BACKUP_TOO_NEW');
  }
  const records = [...links.values()].map(browserRecord);
  if (version === CURRENT_SCHEMA || !records.length) {
    return records;
  }
  const scratch = await createBrowserStore();
  try {
    await scratch.putMany([schemaLink({ version }), ...records]);
    await migrateBrowserStore(scratch);
    return scratch.query((link) => link.id !== SCHEMA_ID);
  } finally {
    await scratch.close();
  }
};

/** Verify and stage the entire dump before replacing one durable root.
 * The existing driver CAS protects concurrent tabs. Their causal records
 * reconcile with the imported records through the regular snapshot watcher.
 */
export const restoreBrowserDump = async (
  driver,
  blob,
  { signal, maxBytes }
) => {
  if (!driver?.revisioned) {
    throw fail('BACKUP_UNAVAILABLE');
  }
  if (blob.size > maxBytes) {
    throw fail('BACKUP_SIZE');
  }
  const records = await migrateRecords(await readDump(blob, signal));
  for (let attempt = 0; ; attempt += 1) {
    signal.throwIfAborted();
    const snapshot = await driver.load();
    const destination = snapshotRecords(snapshot);
    if (destination.get(SCHEMA_ID)?.version !== CURRENT_SCHEMA) {
      throw fail('BACKUP_UNAVAILABLE');
    }
    let restored = 0;
    for (const record of records) {
      if (record.id.startsWith('secret:')) {
        throw invalidRecoveryDump('a recovery record is malformed');
      }
      const previous = destination.get(record.id);
      const next = merge(previous, record);
      if (JSON.stringify(previous) !== JSON.stringify(next)) {
        destination.set(record.id, next);
        restored += 1;
      }
    }
    signal.throwIfAborted();
    if (!restored) {
      return { restored };
    }
    try {
      await driver.save(
        { links: [...destination.values()] },
        { expected: snapshotVersion(snapshot) }
      );
      return { restored };
    } catch (error) {
      if (
        attempt >= 3 ||
        !['STORE_SNAPSHOT_CHANGED', 'STORE_SNAPSHOT_BUSY'].includes(error?.code)
      ) {
        throw error;
      }
    }
  }
};

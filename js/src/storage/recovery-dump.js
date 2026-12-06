/** Independent, streamed Lino recovery files (issue #56).
 * Text: magic line, then one Lino object per line. Binary: magic line,
 * then uint32-BE length + published binary LINO typed-object packets.
 * Manifest, record and end packets use the same model in both formats.
 * A SHA-256 covers every byte before the end packet. This detects damage,
 * not malicious replacement. Raw dumps always exclude secret:* records;
 * the existing encrypted archive remains the way to recover credentials.
 */
import { createReadStream, promises as fs } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import { decodeLine, encodeLine } from 'lino-objects-codec';
import { archivePlainLines, isRecordLine } from './backup-archive.js';
import { writeStreamDurable } from './durable.js';
import { RECOVERY_FORMATS, recoveryFormats } from './recovery-formats.js';
import {
  RECOVERY_HEADER_BYTES as HEADER_BYTES,
  RECOVERY_MAGIC as MAGIC,
  checkedRecoveryManifest,
  checkedRecoveryRecord,
  encodeRecoveryPacket as packet,
  invalidRecoveryDump as invalid,
  readRecoveryPacket,
  recoveryFormatOfBytes,
  recoveryManifest,
} from './recovery-packets.js';

export { RECOVERY_FORMATS, recoveryFormats } from './recovery-formats.js';
export { MAX_DUMP_RECORD_BYTES } from './recovery-packets.js';

export const isRecoveryFile = (name) =>
  /^recovery-.*\.lino(\.bin)?$/.test(name);

export const recoveryFormatOfHandle = async (handle) => {
  const bytes = Buffer.alloc(HEADER_BYTES);
  const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
  return bytesRead === HEADER_BYTES ? recoveryFormatOfBytes(bytes) : null;
};

export const recoveryFormatOf = async (file) => {
  const handle = await fs.open(file, 'r');
  try {
    return await recoveryFormatOfHandle(handle);
  } finally {
    await handle.close();
  }
};

// Decode incrementally, rejecting a declared oversized packet before allocation.
async function* packets(file, format) {
  let pending = Buffer.alloc(0);
  for await (const chunk of createReadStream(file, { start: HEADER_BYTES })) {
    pending = Buffer.concat([pending, chunk]);
    let next;
    while ((next = readRecoveryPacket(pending, format))) {
      yield next;
      pending = pending.subarray(next.raw.length);
    }
  }
  if (pending.length) {
    throw invalid();
  }
}

/** Checked completely before restore writes anything. onLine uses the existing
 * archive replay interface, including tombstones, migrations and batch limits.
 */
export const scanRecoveryDump = async (file, { onLine } = {}) => {
  const format = await recoveryFormatOf(file);
  if (!format) {
    throw invalid();
  }
  const hash = createHash('sha256').update(MAGIC[format]);
  let manifest = null;
  let trailer = null;
  let lines = 0;
  for await (const { raw, value } of packets(file, format)) {
    if (trailer) {
      throw invalid('data after the recovery trailer');
    }
    if (!manifest) {
      manifest = checkedRecoveryManifest(value);
    } else if (value?.kind === 'end') {
      trailer = value;
      continue;
    } else {
      const line = encodeLine({ obj: checkedRecoveryRecord(value) });
      lines += 1;
      await onLine?.(line);
    }
    hash.update(raw);
  }
  const sha256 = hash.digest('hex');
  if (!trailer || trailer.lines !== lines || trailer.sha256 !== sha256) {
    throw invalid();
  }
  return { manifest, trailer, lines, sha256, format };
};

const content = (archive, { format, passphrase, manifest, stats }) => {
  async function* emit() {
    const hash = createHash('sha256');
    const hashed = (bytes) => {
      hash.update(bytes);
      return bytes;
    };
    yield hashed(MAGIC[format]);
    yield hashed(packet(recoveryManifest(manifest), format));
    for await (const line of archivePlainLines(archive, { passphrase })) {
      if (!isRecordLine(line)) {
        continue;
      }
      const record = decodeLine({ notation: line });
      if (typeof record?.id !== 'string' || !record.id) {
        throw invalid('a source archive record is malformed');
      }
      if (record.id.startsWith('secret:')) {
        stats.secretsExcluded += 1;
        continue;
      }
      stats.lines += 1;
      yield hashed(packet({ kind: 'record', value: record }, format));
    }
    stats.sha256 = hash.digest('hex');
    yield packet({ kind: 'end', ...stats }, format);
  }
  return Readable.from(emit(), { objectMode: false });
};

/** Both files are derived from the SAME verified archive, not two live queries.
 * A failed pair is removed; earlier recovery points are never pruned on failure.
 */
export const writeRecoveryDumps = async (
  archive,
  { formats, passphrase, manifest, secretsExcluded = 0 }
) => {
  const prefix = path.join(
    path.dirname(archive),
    `recovery-${manifest.createdAt.replace(/[:.]/g, '-')}-${randomBytes(4).toString('hex')}`
  );
  const written = [];
  const result = [];
  try {
    for (const format of recoveryFormats(formats)) {
      const file = `${prefix}.lino${format === 'binary' ? '.bin' : ''}`;
      const stats = { lines: 0, secretsExcluded, sha256: null };
      written.push(file);
      await writeStreamDurable(
        file,
        content(archive, { format, passphrase, manifest, stats })
      );
      const checked = await scanRecoveryDump(file);
      if (checked.sha256 !== stats.sha256 || checked.lines !== stats.lines) {
        throw invalid('the recovery dump could not be read back');
      }
      result.push({
        file,
        format,
        links: stats.lines,
        secrets: 'excluded',
        secretsExcluded: stats.secretsExcluded,
        sha256: stats.sha256,
        bytes: (await fs.stat(file)).size,
      });
    }
    return result;
  } catch (error) {
    for (const file of written) {
      await fs.unlink(file).catch(() => {});
    }
    throw error;
  }
};

export const pruneRecoveryDumps = async ({ archiveDir, keep }) => {
  if (!Number.isInteger(keep) || keep < 1) {
    return [];
  }
  const files = (await fs.readdir(archiveDir)).filter(isRecoveryFile).sort();
  const removed = [];
  for (const format of RECOVERY_FORMATS) {
    const group = files.filter(
      (file) => file.endsWith('.bin') === (format === 'binary')
    );
    if (group.length <= keep) {
      continue;
    }
    try {
      await scanRecoveryDump(path.join(archiveDir, group.at(-1)));
    } catch {
      continue;
    }
    for (const file of group.slice(0, -keep)) {
      await fs.unlink(path.join(archiveDir, file));
      removed.push(file);
    }
  }
  return removed;
};

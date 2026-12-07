import {
  decodeWire,
  encodeLinoValue,
  LINO_BINARY,
  LINO_LINE,
} from '../transport/lino.js';
import { RECOVERY_FORMATS } from './recovery-formats.js';

const utf8 = new TextEncoder();
export const RECOVERY_MAGIC = {
  text: utf8.encode('MSDUMP1T\n'),
  binary: utf8.encode('MSDUMP1B\n'),
};
export const RECOVERY_HEADER_BYTES = RECOVERY_MAGIC.text.length;
export const MAX_DUMP_RECORD_BYTES = 4 * 1024 * 1024;
const FORMAT = 'meta-sovereign-recovery';

export const invalidRecoveryDump = (
  message = 'the recovery dump is damaged or incomplete'
) => Object.assign(new Error(message), { code: 'BACKUP_INVALID' });

export const recoveryManifest = (details) => ({
  ...details,
  kind: 'manifest',
  format: FORMAT,
  version: 1,
  secrets: 'excluded',
});

export const checkedRecoveryManifest = (value) => {
  if (
    value?.kind !== 'manifest' ||
    value.format !== FORMAT ||
    value.version !== 1 ||
    value.secrets !== 'excluded'
  ) {
    throw invalidRecoveryDump('not a supported recovery manifest');
  }
  return value;
};

export const recoveryFormatOfBytes = (bytes) =>
  RECOVERY_FORMATS.find((format) =>
    RECOVERY_MAGIC[format].every((byte, index) => byte === bytes[index])
  ) ?? null;

export const checkedRecoveryRecord = (value) => {
  const record = value?.value;
  if (
    value?.kind !== 'record' ||
    !record ||
    Array.isArray(record) ||
    typeof record.id !== 'string' ||
    !record.id ||
    record.id.startsWith('secret:')
  ) {
    throw invalidRecoveryDump('a recovery record is malformed');
  }
  return record;
};

export const encodeRecoveryPacket = (value, format) => {
  const text = format === 'text';
  const encoded = encodeLinoValue(value, text ? LINO_LINE : LINO_BINARY);
  const body = text ? utf8.encode(encoded) : encoded;
  if (body.length > MAX_DUMP_RECORD_BYTES) {
    throw invalidRecoveryDump('a recovery record exceeds the 4 MiB limit');
  }
  if (text) {
    const bytes = new Uint8Array(body.length + 1);
    bytes.set(body);
    bytes[body.length] = 10;
    return bytes;
  }
  const bytes = new Uint8Array(body.length + 4);
  new DataView(bytes.buffer).setUint32(0, body.length);
  bytes.set(body, 4);
  return bytes;
};

export const readRecoveryPacket = (pending, format) => {
  const text = format === 'text';
  let length = -1;
  if (text) {
    length = pending.indexOf(10);
  } else if (pending.length >= 4) {
    length = new DataView(pending.buffer, pending.byteOffset, 4).getUint32(0);
  }
  if (
    length > MAX_DUMP_RECORD_BYTES ||
    (length < 0 && pending.length > MAX_DUMP_RECORD_BYTES + 4)
  ) {
    throw invalidRecoveryDump('a recovery record exceeds the 4 MiB limit');
  }
  const size = text ? length + 1 : length + 4;
  if (length < 0 || pending.length < size) {
    return null;
  }
  if (length === 0) {
    throw invalidRecoveryDump();
  }
  const raw = pending.subarray(0, size);
  const body = text ? raw.subarray(0, -1) : raw.subarray(4);
  return { raw, value: decodeWire(body, text ? LINO_LINE : LINO_BINARY) };
};

export const recoverySha256 = async (data) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
};

import { encodeLinoValue, LINO_BINARY, LINO_LINE } from '../transport/lino.js';

const utf8 = new TextEncoder();
export const RECOVERY_MAGIC = {
  text: utf8.encode('MSDUMP1T\n'),
  binary: utf8.encode('MSDUMP1B\n'),
};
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

import {
  decodeWire,
  encodeLinoValue,
  LINO_BINARY,
  LINO_LINE,
} from '../../transport/lino.js';

export const ARCHIVE_CATALOG_ROUTE = '/api/media/catalog';
export const CATALOG_VERSION = 1;
const MAX_FRAME_BYTES = 4096;
const textEncoder = new TextEncoder();

export const catalogEncoding = (encoding) =>
  encoding === 'binary' ? LINO_BINARY : LINO_LINE;

const invalidCatalog = () => new Error('incomplete or invalid archive catalog');

export const encodeCatalogRecord = (record, type) => {
  const encoded = encodeLinoValue(record, type);
  const bytes =
    typeof encoded === 'string' ? textEncoder.encode(encoded) : encoded;
  if (!bytes.length || bytes.length > MAX_FRAME_BYTES) {
    throw invalidCatalog();
  }
  const frame = new Uint8Array(4 + bytes.length);
  new DataView(frame.buffer).setUint32(0, bytes.length);
  frame.set(bytes, 4);
  return frame;
};

/** Frames are a big-endian byte length followed by a single Lino value. */
export async function* readCatalogRecords(body, type, signal) {
  if (!body) {
    throw invalidCatalog();
  }
  const reader = body.getReader();
  const frame = new Uint8Array(4 + MAX_FRAME_BYTES);
  const header = new DataView(frame.buffer);
  let used = 0;
  let need = 4;
  const cancel = () => reader.cancel().catch(() => {});
  signal.addEventListener('abort', cancel, { once: true });
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) {
        signal.throwIfAborted();
        break;
      }
      let offset = 0;
      while (offset < value.length) {
        signal.throwIfAborted();
        const n = Math.min(need - used, value.length - offset);
        frame.set(value.subarray(offset, offset + n), used);
        used += n;
        offset += n;
        if (used < need) {
          continue;
        }
        if (need === 4) {
          const length = header.getUint32(0);
          if (!length || length > MAX_FRAME_BYTES) {
            throw invalidCatalog();
          }
          need += length;
          continue;
        }
        yield decodeWire(frame.subarray(4, used), type);
        used = 0;
        need = 4;
      }
    }
    if (used) {
      throw invalidCatalog();
    }
  } finally {
    signal.removeEventListener('abort', cancel);
    await cancel();
    reader.releaseLock();
  }
}

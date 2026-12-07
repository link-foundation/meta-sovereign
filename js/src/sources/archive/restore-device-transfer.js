import { createHash, randomBytes } from 'node:crypto';
import { constants, promises as fs } from 'node:fs';
import path from 'node:path';
import { writeFileDurable } from '../../storage/durable.js';
import {
  MAX_BUNDLE_BYTES,
  MAX_TRANSFER_HEADER,
  copyError,
  readTransfer,
  unpackTransfers,
} from './device-transfer.js';

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const MAX_DEVICE_TRANSFER_BYTES = MAX_BUNDLE_BYTES + MAX_TRANSFER_HEADER;

const readRange = async (handle, start, size) => {
  const bytes = new Uint8Array(size);
  let offset = 0;
  while (offset < size) {
    const { bytesRead } = await handle.read(
      bytes,
      offset,
      size - offset,
      start + offset
    );
    if (!bytesRead) {
      throw copyError('transfer');
    }
    offset += bytesRead;
  }
  return bytes.buffer;
};

// The same checked offsets as browser Blob slices, backed by an open file.
const fileRange = (handle, start, size) => ({
  size,
  slice(from, to = size) {
    const end = Math.min(to, size);
    return fileRange(handle, start + from, Math.max(0, end - from));
  },
  arrayBuffer: () => readRange(handle, start, size),
  text: async () =>
    new TextDecoder().decode(await readRange(handle, start, size)),
});

const alreadyRestored = async (file, bytes, sha256) => {
  const current = await fs.lstat(file).catch((error) => {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  });
  if (!current?.isFile() || current.size !== bytes.length) {
    return false;
  }
  const handle = await fs.open(file, 'r');
  try {
    const currentBytes = await readRange(handle, 0, bytes.length);
    return digest(new Uint8Array(currentBytes)) === sha256;
  } finally {
    await handle.close();
  }
};

const restorePart = async (part, mediaDir, completed) => {
  const { item, parsed, bytes } = await readTransfer(part);
  if (digest(bytes) !== parsed.sha256) {
    throw copyError('integrity');
  }
  if (completed.has(item.path)) {
    return;
  }
  const extension = parsed.ext ? `.${parsed.ext}` : '';
  const file = path.join(
    mediaDir,
    parsed.network,
    `${parsed.sha256}${extension}`
  );
  if (!(await alreadyRestored(file, bytes, parsed.sha256))) {
    await writeFileDurable(file, bytes, {
      tag: `-transfer-${randomBytes(8).toString('hex')}`,
    });
  }
  completed.add(item.path);
};

/** Restore verified file bytes without importing or modifying chat records. */
export const restoreDeviceTransfer = async (input, mediaDir) => {
  const handle = await fs.open(
    input,
    constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)
  );
  try {
    const info = await handle.stat();
    if (
      !info.isFile() ||
      info.size === 0 ||
      info.size > MAX_DEVICE_TRANSFER_BYTES
    ) {
      throw copyError('transfer');
    }
    const parts = await unpackTransfers(fileRange(handle, 0, info.size));
    const completed = new Set();
    const failed = [];
    for (const [index, part] of parts.entries()) {
      try {
        await restorePart(part, mediaDir, completed);
      } catch (error) {
        const code = ['integrity', 'transfer'].includes(error?.code)
          ? error.code
          : 'write-failed';
        failed.push({ part: index + 1, code });
      }
    }
    return { saved: completed.size, failed };
  } finally {
    await handle.close();
  }
};

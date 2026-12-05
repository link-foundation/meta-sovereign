import {
  archiveMediaInlineType,
  parseMediaPath,
} from '../sources/archive/media-path.js';
import { sha256Hex } from './download/verify.js';

const MAX_COPY_BYTES = 16 * 1024 * 1024;

const copyError = (code) => Object.assign(new Error(code), { code });

const copyItem = (item) => {
  const parsed = item?.path && parseMediaPath(item.path);
  return parsed &&
    !item.omitted &&
    Number.isSafeInteger(item.size) &&
    item.size >= 0 &&
    item.size <= MAX_COPY_BYTES
    ? parsed
    : null;
};

const readBytes = async (response, size) => {
  if (response.status !== 200 || (!response.body && size !== 0)) {
    throw copyError('download');
  }
  const bytes = new Uint8Array(size);
  if (!response.body) {
    return bytes;
  }
  const reader = response.body.getReader();
  let filled = 0;
  try {
    let chunk = await reader.read();
    while (!chunk.done) {
      if (chunk.value.length > size - filled) {
        throw copyError('integrity');
      }
      bytes.set(chunk.value, filled);
      filled += chunk.value.length;
      chunk = await reader.read();
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (filled !== size) {
    throw copyError('integrity');
  }
  return bytes;
};

const attachmentStore = (factory, account) => {
  let opening;
  const open = () =>
    (opening ??= new Promise((resolve, reject) => {
      const request = factory.open(`meta-sovereign-archive-copy-${account}`, 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore('attachments');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      opening = null;
      throw error;
    }));
  const transact = async (mode, action) => {
    const database = await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('attachments', mode);
      const request = action(transaction.objectStore('attachments'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  };
  return {
    read: (path) => transact('readonly', (store) => store.get(path)),
    write: (path, value) =>
      transact('readwrite', (store) => store.put(value, path)),
    remove: (path) => transact('readwrite', (store) => store.delete(path)),
  };
};

export const createArchiveDeviceCopy = ({
  account,
  factory = globalThis.indexedDB,
  store = factory && attachmentStore(factory, account),
  subtle = globalThis.crypto?.subtle,
  fetchImpl = globalThis.fetch,
}) => {
  if (!store || !subtle) {
    return null;
  }
  return {
    supports: (item) => Boolean(copyItem(item)),
    async read(item) {
      if (!copyItem(item)) {
        return null;
      }
      const saved = await store.read(item.path);
      return saved
        ? new globalThis.Blob([saved.bytes], { type: saved.type })
        : null;
    },
    async save(item, url, signal) {
      const parsed = copyItem(item);
      if (!parsed || !url) {
        throw copyError('unavailable');
      }
      const response = await fetchImpl(url, {
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        signal,
      });
      const bytes = await readBytes(response, item.size);
      if ((await sha256Hex(bytes, subtle)) !== parsed.sha256) {
        throw copyError('integrity');
      }
      signal?.throwIfAborted();
      await store.write(item.path, {
        bytes,
        type: archiveMediaInlineType(parsed.ext) ?? 'application/octet-stream',
      });
    },
    async remove(item) {
      if (copyItem(item)) {
        await store.remove(item.path);
      }
    },
  };
};

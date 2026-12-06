import {
  archiveMediaInlineType,
  parseMediaPath,
} from '../sources/archive/media-path.js';
import {
  BUNDLE_MARKER,
  FILES_PER_PAGE,
  MAX_BUNDLE_BYTES,
  TRANSFER_MARKER,
  copyError,
  copyItem,
  readTransfer,
  safeName,
  unpackTransfers,
} from '../sources/archive/device-transfer.js';
import { sha256Hex } from './download/verify.js';

const mediaPrefix = '/api/media/';
const metadataKey = (path) => `metadata:${path}`;
const excludedKey = (path) => `excluded:${path}`;

const writeAttachment = (store, path, value, details, automatic) => {
  let written = false;
  const put = () => {
    store.put(details, metadataKey(path));
    store.put(value, path);
    written = true;
  };
  if (automatic) {
    // The automatic save and an owner's removal serialize in IndexedDB.
    const excluded = store.getKey(excludedKey(path));
    excluded.onsuccess = () => {
      if (excluded.result === undefined) {
        put();
      }
    };
  } else {
    store.delete(excludedKey(path));
    put();
  }
  return () => written;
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
      transaction.oncomplete = () =>
        resolve(typeof request === 'function' ? request() : request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  };
  return {
    read: (path) => transact('readonly', (store) => store.get(path)),
    has: async (path) =>
      Boolean(await transact('readonly', (store) => store.getKey(path))),
    excluded: async (path) =>
      Boolean(
        await transact('readonly', (store) => store.getKey(excludedKey(path)))
      ),
    write: (path, value, details, automatic) =>
      transact('readwrite', (store) =>
        writeAttachment(store, path, value, details, automatic)
      ),
    remove: (path) =>
      transact('readwrite', (store) => {
        store.put(true, excludedKey(path));
        store.delete(metadataKey(path));
        return store.delete(path);
      }),
    list: async (after) => {
      const queries = [];
      const paths = await transact('readonly', (store) => {
        const range = globalThis.IDBKeyRange.bound(
          after ?? mediaPrefix,
          `${mediaPrefix}\uffff`,
          true,
          true
        );
        const keys = store.getAllKeys(range, FILES_PER_PAGE + 1);
        // This transaction reads keys and small metadata records only. Copies
        // from before the catalog have a key but no metadata.
        keys.onsuccess = () => {
          for (const path of keys.result.slice(0, FILES_PER_PAGE)) {
            queries.push([path, store.get(metadataKey(path))]);
          }
        };
        return keys;
      });
      return {
        files: queries.map(([path, details]) => ({
          path,
          name: details.result?.name,
          size: details.result?.size,
        })),
        next: paths.length > FILES_PER_PAGE ? paths[FILES_PER_PAGE - 1] : null,
      };
    },
  };
};

const savedBlob = (saved) =>
  saved ? new globalThis.Blob([saved.bytes], { type: saved.type }) : null;

const copySubscriptions = () => {
  const listeners = new Map();
  return {
    changed(path, saved) {
      const subscribers = listeners.get(path);
      if (subscribers) {
        const blob = savedBlob(saved);
        for (const listener of subscribers) {
          listener(blob);
        }
      }
    },
    subscribe(path, listener) {
      const current = listeners.get(path) ?? new Set();
      current.add(listener);
      listeners.set(path, current);
      return () => {
        current.delete(listener);
        if (current.size === 0) {
          listeners.delete(path);
        }
      };
    },
  };
};

const saveSelectedArchiveCopies = async (
  items,
  { read, save, urlFor, signal }
) => {
  const files = [...new Map(items.map((item) => [item.path, item])).values()];
  if (
    files.length > FILES_PER_PAGE ||
    files.some((item) => !copyItem(item)) ||
    files.reduce((total, item) => total + item.size, 0) > MAX_BUNDLE_BYTES
  ) {
    throw copyError('selection-size');
  }
  let saved = 0;
  let failed = 0;
  for (const file of files) {
    signal?.throwIfAborted();
    try {
      const existing = await read(file.path);
      if (existing?.bytes?.byteLength !== file.size) {
        const url = await urlFor(file.path);
        signal?.throwIfAborted();
        await save(file, url, signal);
      }
      saved += 1;
    } catch {
      signal?.throwIfAborted();
      failed += 1;
    }
  }
  signal?.throwIfAborted();
  return { saved, failed };
};

const fetchArchiveCopy = async (
  item,
  url,
  { fetchImpl, saveVerified, signal, automatic }
) => {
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
  return saveVerified(item, parsed, bytes, signal, automatic);
};

const verifyBytes = async (bytes, parsed, subtle) => {
  if ((await sha256Hex(bytes, subtle)) !== parsed.sha256) {
    throw copyError('integrity');
  }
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
  const { changed, subscribe } = copySubscriptions();
  const openSaved = async (path) => {
    if (typeof path !== 'string' || !parseMediaPath(path)) {
      return null;
    }
    return savedBlob(await store.read(path));
  };
  const removeSaved = async (path) => {
    if (typeof path === 'string' && parseMediaPath(path)) {
      await store.remove(path);
      changed(path);
    }
  };
  const saveVerified = async (item, parsed, bytes, signal, automatic) => {
    await verifyBytes(bytes, parsed, subtle);
    signal?.throwIfAborted();
    const saved = {
      bytes,
      type: archiveMediaInlineType(parsed.ext) ?? 'application/octet-stream',
    };
    const written = await store.write(
      item.path,
      saved,
      { name: safeName(item.name), size: bytes.length },
      automatic
    );
    if (written !== false) {
      changed(item.path, saved);
    }
    return written !== false;
  };
  const save = (item, url, signal, { automatic = false } = {}) =>
    fetchArchiveCopy(item, url, { fetchImpl, saveVerified, signal, automatic });
  const restoreTransfer = async (file, signal) => {
    signal?.throwIfAborted();
    const { item, parsed, bytes } = await readTransfer(file);
    await saveVerified(item, parsed, bytes, signal);
    return item.path;
  };
  const exportTransfer = async (file) => {
    const saved = await openSaved(file?.path);
    const item = {
      path: file?.path,
      size: saved?.size,
      name: safeName(file?.name),
    };
    const parsed = copyItem(item);
    if (!parsed) {
      throw copyError('unavailable');
    }
    await verifyBytes(
      new Uint8Array(await saved.arrayBuffer()),
      parsed,
      subtle
    );
    return new globalThis.Blob([
      `${TRANSFER_MARKER}\n${JSON.stringify(item)}\n`,
      saved,
    ]);
  };
  return {
    supports: (item) => Boolean(copyItem(item)),
    has: (path) => store.has(path),
    excluded: (path) => store.excluded(path),
    subscribe,
    list: async (after) => store.list(after),
    openSaved,
    removeSaved,
    read: (item) =>
      copyItem(item) ? openSaved(item.path) : Promise.resolve(null),
    exportTransfer,
    async exportTransfers(files, signal) {
      if (!files.length || files.length > FILES_PER_PAGE) {
        throw copyError('transfer');
      }
      const parts = [];
      let total = 0;
      for (const file of files) {
        signal?.throwIfAborted();
        const part = await exportTransfer(file);
        total += part.size;
        if (total > MAX_BUNDLE_BYTES) {
          throw copyError('bundle-size');
        }
        parts.push(part);
      }
      signal?.throwIfAborted();
      return new globalThis.Blob([
        `${BUNDLE_MARKER}${JSON.stringify(parts.map((part) => part.size))}\n`,
        ...parts,
      ]);
    },
    async importTransfer(file, signal) {
      await restoreTransfer(file, signal);
    },
    async importTransfers(files, signal) {
      const saved = new Set();
      const failed = [];
      for (const file of files) {
        signal?.throwIfAborted();
        const label = safeName(file?.name);
        let parts;
        try {
          parts = await unpackTransfers(file);
        } catch {
          signal?.throwIfAborted();
          failed.push(label);
          continue;
        }
        let index = 0;
        for (const part of parts) {
          index += 1;
          signal?.throwIfAborted();
          try {
            saved.add(await restoreTransfer(part, signal));
          } catch {
            signal?.throwIfAborted();
            failed.push(
              parts.length > 1 && label ? `${label} #${index}` : label
            );
          }
        }
      }
      return { saved: saved.size, failed };
    },
    save,
    saveSelection: (items, urlFor, signal) =>
      saveSelectedArchiveCopies(items, {
        read: (path) => store.read(path),
        save,
        urlFor,
        signal,
      }),
    async remove(item) {
      if (copyItem(item)) {
        await removeSaved(item.path);
      }
    },
  };
};

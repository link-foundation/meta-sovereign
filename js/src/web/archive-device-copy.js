import {
  archiveMediaInlineType,
  parseMediaPath,
} from '../sources/archive/media-path.js';
import { sha256Hex } from './download/verify.js';

const MAX_COPY_BYTES = 16 * 1024 * 1024;
const MAX_TRANSFER_HEADER = 2048;
const TRANSFER_MARKER = 'MS-ATTACHMENT/1';
const FILES_PER_PAGE = 25;
const BUNDLE_MARKER = 'MS-ATTACHMENTS/1\n';
const MAX_BUNDLE_BYTES = 64 * 1024 * 1024;
const mediaPrefix = '/api/media/';
const metadataKey = (path) => `metadata:${path}`;

const copyError = (code) => Object.assign(new Error(code), { code });

const copyItem = (item) => {
  const parsed = typeof item?.path === 'string' && parseMediaPath(item.path);
  return parsed &&
    !item.omitted &&
    Number.isSafeInteger(item.size) &&
    item.size >= 0 &&
    item.size <= MAX_COPY_BYTES
    ? parsed
    : null;
};

const safeName = (name) =>
  typeof name === 'string'
    ? name.split(/[/\\]/).pop().trim().slice(0, 180)
    : '';

const readTransfer = async (file) => {
  if (!file || file.size > MAX_COPY_BYTES + MAX_TRANSFER_HEADER) {
    throw copyError('transfer');
  }
  const header = new Uint8Array(
    await file.slice(0, MAX_TRANSFER_HEADER).arrayBuffer()
  );
  const versionEnd = header.indexOf(10);
  const headerEnd = header.indexOf(10, versionEnd + 1);
  let item;
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    if (
      versionEnd < 0 ||
      headerEnd < 0 ||
      decoder.decode(header.subarray(0, versionEnd)) !== TRANSFER_MARKER
    ) {
      throw copyError('transfer');
    }
    item = JSON.parse(
      decoder.decode(header.subarray(versionEnd + 1, headerEnd))
    );
  } catch {
    throw copyError('transfer');
  }
  const parsed = copyItem(item);
  if (!parsed || file.size - (headerEnd + 1) !== item.size) {
    throw copyError('transfer');
  }
  return {
    item,
    parsed,
    bytes: new Uint8Array(await file.slice(headerEnd + 1).arrayBuffer()),
  };
};

const unpackTransfers = async (file) => {
  if ((await file.slice(0, BUNDLE_MARKER.length).text()) !== BUNDLE_MARKER) {
    return [file];
  }
  if (file.size > MAX_BUNDLE_BYTES + MAX_TRANSFER_HEADER) {
    throw copyError('transfer');
  }
  const header = new Uint8Array(
    await file.slice(BUNDLE_MARKER.length, MAX_TRANSFER_HEADER).arrayBuffer()
  );
  const headerEnd = header.indexOf(10);
  if (headerEnd < 0) {
    throw copyError('transfer');
  }
  const lengths = JSON.parse(
    new TextDecoder().decode(header.subarray(0, headerEnd))
  );
  if (
    !Array.isArray(lengths) ||
    !lengths.length ||
    lengths.length > FILES_PER_PAGE
  ) {
    throw copyError('transfer');
  }
  let offset = BUNDLE_MARKER.length + headerEnd + 1;
  if (file.size - offset > MAX_BUNDLE_BYTES) {
    throw copyError('transfer');
  }
  const parts = [];
  for (const length of lengths) {
    if (
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > MAX_COPY_BYTES + MAX_TRANSFER_HEADER ||
      length > file.size - offset
    ) {
      throw copyError('transfer');
    }
    parts.push(file.slice(offset, offset + length));
    offset += length;
  }
  if (offset !== file.size) {
    throw copyError('transfer');
  }
  return parts;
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
    write: (path, value, details) =>
      transact('readwrite', (store) => {
        store.put(details, metadataKey(path));
        return store.put(value, path);
      }),
    remove: (path) =>
      transact('readwrite', (store) => {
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
  const openSaved = async (path) => {
    if (typeof path !== 'string' || !parseMediaPath(path)) {
      return null;
    }
    const saved = await store.read(path);
    return saved
      ? new globalThis.Blob([saved.bytes], { type: saved.type })
      : null;
  };
  const removeSaved = async (path) => {
    if (typeof path === 'string' && parseMediaPath(path)) {
      await store.remove(path);
    }
  };
  const verify = async (bytes, parsed) => {
    if ((await sha256Hex(bytes, subtle)) !== parsed.sha256) {
      throw copyError('integrity');
    }
  };
  const saveVerified = async (item, parsed, bytes, signal) => {
    await verify(bytes, parsed);
    signal?.throwIfAborted();
    await store.write(
      item.path,
      {
        bytes,
        type: archiveMediaInlineType(parsed.ext) ?? 'application/octet-stream',
      },
      { name: safeName(item.name), size: bytes.length }
    );
  };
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
    await verify(new Uint8Array(await saved.arrayBuffer()), parsed);
    return new globalThis.Blob([
      `${TRANSFER_MARKER}\n${JSON.stringify(item)}\n`,
      saved,
    ]);
  };
  return {
    supports: (item) => Boolean(copyItem(item)),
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
      await saveVerified(item, parsed, bytes, signal);
    },
    async remove(item) {
      if (copyItem(item)) {
        await removeSaved(item.path);
      }
    },
  };
};

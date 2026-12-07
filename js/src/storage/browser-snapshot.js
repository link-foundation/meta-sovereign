// Snapshot revisions belong to a browser persistence root, not to replicated
// Link records. Legacy roots are compared by their complete serialized value.
const REVISION = '__msSnapshotRevision';

export const snapshotVersion = (snapshot) =>
  typeof snapshot?.[REVISION] === 'string'
    ? `revision:${snapshot[REVISION]}`
    : `legacy:${JSON.stringify(snapshot ?? null)}`;

export const assertSnapshotVersion = (snapshot, expected) => {
  if (snapshotVersion(snapshot) !== expected) {
    throw Object.assign(
      new Error(
        'Another tab changed the saved data. This write was not saved. Keep a copy of your unsaved changes before reloading.'
      ),
      { code: 'STORE_SNAPSHOT_CHANGED' }
    );
  }
};

// Direct driver callers also get protection after load. The browser store
// supplies its own expected version, so sharing a driver cannot reset another
// open store's baseline. Only successful durable commits advance that version.
export const versionedSnapshotDriver = ({ load, save, notifications }) => {
  let baseline;
  let initialRead;
  return {
    revisioned: true,
    watch: notifications?.watch,
    async load() {
      const snapshot = await load();
      baseline = snapshotVersion(snapshot);
      return snapshot;
    },
    async save(snapshot, options = {}) {
      if (!Object.hasOwn(options, 'expected') && baseline === undefined) {
        initialRead ??= load().then(snapshotVersion);
        baseline ??= await initialRead;
      }
      const expected = Object.hasOwn(options, 'expected')
        ? options.expected
        : baseline;
      const next = {
        ...snapshot,
        [REVISION]: globalThis.crypto.randomUUID(),
      };
      await save(next, expected);
      baseline = snapshotVersion(next);
      notifications?.publish();
      return baseline;
    },
  };
};

/** Compare and write inside the SAME native readwrite transaction. */
export const saveIndexedSnapshot = (db, storeName, key, next, expected) =>
  new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    let failure;
    const fail = (error) => {
      failure ??= error;
      try {
        tx.abort();
      } catch {
        // A request error may already have aborted the transaction.
      }
      reject(failure);
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(failure ?? tx.error);
    tx.onerror = () => fail(tx.error);
    try {
      const obj = tx.objectStore(storeName);
      const read = obj.get(key);
      read.onerror = () => fail(read.error);
      read.onsuccess = () => {
        try {
          assertSnapshotVersion(read.result, expected);
          // Remain in the request callback: Safari may deactivate a
          // transaction across an unrelated asynchronous continuation.
          const put = obj.put(next, key);
          put.onerror = () => fail(put.error);
        } catch (error) {
          fail(error);
        }
      };
    } catch (error) {
      fail(error);
    }
  });

const snapshotBusy = () =>
  Object.assign(
    new Error(
      'Another tab is saving data. This write was not saved; retry it.'
    ),
    { code: 'STORE_SNAPSHOT_BUSY' }
  );

const snapshotUnconfirmed = (cause) =>
  Object.assign(
    new Error(
      'The browser could not confirm the save. Keep a copy of your changes and check the saved data before retrying.',
      { cause }
    ),
    { code: 'STORE_SNAPSHOT_UNCONFIRMED' }
  );

export const saveLocalSnapshot = async (
  storage,
  key,
  locks,
  next,
  expected,
  storageManager
) => {
  if (!locks?.request) {
    throw Object.assign(
      new Error(
        'Safe local storage writes require Web Locks. Enable IndexedDB or open the app at a secure address.'
      ),
      { code: 'STORE_COORDINATION_UNAVAILABLE' }
    );
  }
  // Cancel the wait for a suspended holder, then keep the lock through readback.
  const waiting = new AbortController();
  const timer = globalThis.setTimeout(() => waiting.abort(), 2000);
  try {
    return await locks.request(
      `meta-sovereign:snapshot:${key}`,
      { signal: waiting.signal },
      async (lock) => {
        globalThis.clearTimeout(timer);
        if (!lock) {
          throw snapshotBusy();
        }
        // WebKit transfers cached localStorage changes and Web Locks through
        // different processes. Query the storage process on both sides of the
        // compare and write to receive pending changes before handing off.
        // persisted() is read-only. Its eviction-policy result is irrelevant.
        await storageManager?.persisted?.();
        const raw = storage.getItem(key);
        let before = null;
        try {
          before = raw ? JSON.parse(raw) : null;
        } catch {
          // Keep the legacy load contract for malformed local snapshots.
        }
        assertSnapshotVersion(before, expected);
        const serialized = JSON.stringify(next);
        storage.setItem(key, serialized);
        let readBack;
        try {
          await storageManager?.persisted?.();
          readBack = storage.getItem(key);
        } catch (error) {
          throw snapshotUnconfirmed(error);
        }
        if (readBack !== serialized) {
          throw snapshotUnconfirmed();
        }
      }
    );
  } catch (error) {
    if (waiting.signal.aborted && error?.name === 'AbortError') {
      throw snapshotBusy();
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timer);
  }
};

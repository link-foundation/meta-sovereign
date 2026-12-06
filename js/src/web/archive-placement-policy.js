import { getLocalStorage } from '../storage/local-storage.js';
import { deviceCopy } from './archive-device-copy-browser.js';
import {
  ARCHIVE_CATALOG_CHANGED_EVENT,
  copyArchiveCatalog,
} from './archive-device-placement.js';
import { workspaceName } from './cloud-workspace.js';
import { LOCKED_EVENT } from './passcode.js';
import { READ_RECOVERED_EVENT } from './read-retry.js';
import { activeAccount } from './telegram-account-scope.js';

const STORAGE_KEY = 'metaSovereignAutomaticArchiveSource';
const FOREGROUND_REFRESH_MS = 5 * 60 * 1000;
const PREFERENCE_EVENT = 'ms-archive-placement-preference';

const enabled = () => activeAccount() === 1 && !workspaceName();

const storedSource = (allowed, storage) => {
  try {
    return allowed() ? (storage()?.getItem(STORAGE_KEY) ?? null) : null;
  } catch {
    return null;
  }
};

const saveSource = (allowed, storage, target, source) => {
  try {
    const local = allowed() && storage();
    if (!local) {
      return false;
    }
    if (source) {
      local.setItem(STORAGE_KEY, source);
    } else {
      local.removeItem(STORAGE_KEY);
    }
    target.dispatchEvent(new globalThis.Event(PREFERENCE_EVENT));
    return true;
  } catch {
    return false;
  }
};

export const createArchivePlacementPolicy = ({
  target = globalThis,
  storage = () => getLocalStorage(target),
  allowed = enabled,
  device = deviceCopy,
  copy = copyArchiveCatalog,
  now = Date.now,
} = {}) => {
  const readSource = () => storedSource(allowed, storage);
  const listeners = new Set();
  let state = { source: readSource(), pending: false, receipt: null };
  const publish = (next) => {
    state = next;
    for (const listener of listeners) {
      listener();
    }
  };
  const setSource = (source) => saveSource(allowed, storage, target, source);
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  const watch = (api) => {
    if (!device || !allowed() || !api?.openArchiveCatalog) {
      return undefined;
    }
    let active = null;
    let repeat = false;
    let closed = false;
    let lastScan = -Infinity;

    const copyFrom = ({ source, controller }) => {
      const { signal } = controller;
      const run = () =>
        signal.aborted
          ? null
          : copy({
              open: api.openArchiveCatalog,
              device,
              origin: source,
              signal,
              automatic: true,
            });
      const locks = target.navigator?.locks;
      return locks
        ? locks.request(
            STORAGE_KEY,
            { ifAvailable: true },
            (lock) => lock && run()
          )
        : run();
    };

    const scan = async (work) => {
      const { source } = work;
      let receipt = null;
      try {
        if ((await api.serverOrigin()) === source) {
          receipt = await copyFrom(work);
        }
      } catch {
        // The source may have disconnected before starting the copy.
      } finally {
        active = null;
        if (!closed && state.source === source) {
          publish({ source, pending: false, receipt });
        }
        if (repeat) {
          repeat = false;
          wake();
        }
      }
    };

    const cancel = () => {
      repeat = false;
      active?.controller.abort();
    };
    const wake = (event) => {
      if (closed) {
        return;
      }
      const source = readSource();
      if (state.source !== source) {
        cancel();
        publish({ source, pending: false, receipt: null });
      }
      if (
        !source ||
        target.document?.visibilityState === 'hidden' ||
        target.navigator?.onLine === false
      ) {
        return;
      }
      if (
        event?.type === 'visibilitychange' &&
        now() - lastScan < FOREGROUND_REFRESH_MS
      ) {
        return;
      }
      if (active) {
        repeat ||=
          active.controller.signal.aborted ||
          event?.type === ARCHIVE_CATALOG_CHANGED_EVENT;
        return;
      }
      lastScan = now();
      active = { source, controller: new globalThis.AbortController() };
      publish({ source, pending: true, receipt: state.receipt });
      void scan(active);
    };
    const crossTab = (event) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        wake(event);
      }
    };
    const restartEvents = [
      PREFERENCE_EVENT,
      'online',
      'visibilitychange',
      READ_RECOVERED_EVENT,
      ARCHIVE_CATALOG_CHANGED_EVENT,
    ];
    const stopEvents = ['offline', LOCKED_EVENT];
    restartEvents.forEach((name) => target.addEventListener(name, wake));
    stopEvents.forEach((name) => target.addEventListener(name, cancel));
    target.addEventListener('storage', crossTab);
    wake();
    return () => {
      closed = true;
      cancel();
      restartEvents.forEach((name) => target.removeEventListener(name, wake));
      stopEvents.forEach((name) => target.removeEventListener(name, cancel));
      target.removeEventListener('storage', crossTab);
    };
  };
  return { subscribe, snapshot: () => state, setSource, watch };
};

export const archivePlacementPolicy = createArchivePlacementPolicy();

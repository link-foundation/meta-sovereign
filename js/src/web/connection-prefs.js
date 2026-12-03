import { getLocalStorage } from '../storage/local-storage.js';
import { LINO_BINARY, LINO_TEXT } from '../transport/lino.js';
import { createLinoFetch } from '../transport/fetch.js';

import { useSyncExternalStore } from 'react';

export const BROWSER_ONLY_KEY = 'metaSovereignOfferBrowserOnly';
export const CONNECTED_KEY = 'metaSovereignConnectedBefore';
export const TELEGRAM_CONNECTED_KEY = 'metaSovereignTelegramConnectedBefore';
const CHANGED = 'ms-connection-preferences';
const BINARY_HTTP_KEY = 'metaSovereignBinaryLinoHttp';
let temporaryBinaryHttp;
const read = (key) => {
  try {
    return getLocalStorage()?.getItem(key) === 'true';
  } catch {
    return false;
  }
};
const write = (key, value) => {
  try {
    getLocalStorage()?.setItem(key, String(value));
  } catch {
    /* Connection recovery still works when browser storage is disabled. */
  }
  globalThis.dispatchEvent?.(new globalThis.Event(CHANGED));
};
const subscribe = (listener) => {
  globalThis.addEventListener?.(CHANGED, listener);
  globalThis.addEventListener?.('storage', listener);
  return () => {
    globalThis.removeEventListener?.(CHANGED, listener);
    globalThis.removeEventListener?.('storage', listener);
  };
};
const useFlag = (key) =>
  useSyncExternalStore(
    subscribe,
    () => read(key),
    () => false
  );
export const rememberServerConnection = () => {
  if (!read(CONNECTED_KEY)) {
    write(CONNECTED_KEY, true);
  }
};
export const rememberTelegramConnection = () => {
  if (!read(TELEGRAM_CONNECTED_KEY)) {
    write(TELEGRAM_CONNECTED_KEY, true);
  }
};
export const useConnectionHistory = () => {
  const server = useFlag(CONNECTED_KEY);
  const telegram = useFlag(TELEGRAM_CONNECTED_KEY);
  return server || telegram;
};
export const useBrowserOnlyOffer = () => [
  useFlag(BROWSER_ONLY_KEY),
  (value) => write(BROWSER_ONLY_KEY, value),
];

const binaryHttp = () => temporaryBinaryHttp ?? read(BINARY_HTTP_KEY);
export const httpLinoType = () => (binaryHttp() ? LINO_BINARY : LINO_TEXT);

const setHttpLinoEncoding = (encoding) => {
  const binary = encoding === 'binary';
  temporaryBinaryHttp = binary;
  try {
    const storage = getLocalStorage();
    if (storage) {
      storage.setItem(BINARY_HTTP_KEY, String(binary));
      temporaryBinaryHttp = undefined;
    }
  } catch {
    // Keep the selection for this page when browser storage is unavailable.
  }
  globalThis.dispatchEvent?.(new globalThis.Event(CHANGED));
};

export const useHttpLinoEncoding = () => [
  useSyncExternalStore(subscribe, binaryHttp, () => false) ? 'binary' : 'text',
  setHttpLinoEncoding,
];

// Set the preference when dispatching a request so a settings change needs no
// navigation and never retries a write. In-flight replies keep their own MIME.
export const createBrowserLinoFetch = (fetchImpl) => {
  const request = {
    [LINO_TEXT]: createLinoFetch(fetchImpl),
    [LINO_BINARY]: createLinoFetch(fetchImpl, { type: LINO_BINARY }),
  };
  return (url, init) => request[httpLinoType()](url, init);
};

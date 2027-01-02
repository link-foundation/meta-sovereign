// Files belong to this browser origin. No host filesystem or server access.
import { getLocalStorage } from '../storage/local-storage.js';

const prefix = 'metaSovereign.workspace.file.';
const listeners = new Set();

const storage = () => {
  const store = getLocalStorage();
  if (!store) {
    throw new Error('Browser storage is unavailable.');
  }
  return store;
};

export const validateFileName = (name) => {
  if (
    typeof name !== 'string' ||
    name.trim() !== name ||
    name.length > 255 ||
    /[\\\p{Cc}]/u.test(name) ||
    name.split('/').some((part) => !part || part === '.' || part === '..')
  ) {
    throw new Error('Enter a relative file name of up to 255 characters.');
  }
  return name;
};

export const listFiles = () => {
  const store = storage();
  const names = [];
  for (let index = 0; index < store.length; index++) {
    const key = store.key(index);
    if (key?.startsWith(prefix)) {
      names.push(key.slice(prefix.length));
    }
  }
  return names.sort();
};

export const readFile = (name) =>
  storage().getItem(prefix + validateFileName(name));

const publish = (name) => {
  for (const listener of listeners) {
    listener(name);
  }
};

export const writeFile = (name, text, { append = false, expected } = {}) => {
  if (typeof text !== 'string') {
    throw new TypeError('Only text files are supported.');
  }
  const previous = readFile(name);
  if (expected !== undefined && previous !== expected) {
    throw new Error('File changed. Reopen it or save under another name.');
  }
  const value = append ? (previous ?? '') + text : text;
  storage().setItem(prefix + name, value);
  publish(name);
  return value;
};

export const deleteFile = (name) => {
  if (readFile(name) === null) {
    return false;
  }
  storage().removeItem(prefix + name);
  publish(name);
  return true;
};

export const subscribeFiles = (listener) => {
  const onStorage = ({ key }) => {
    if (key === null || key.startsWith(prefix)) {
      listener(key?.slice(prefix.length) ?? null);
    }
  };
  listeners.add(listener);
  globalThis.addEventListener?.('storage', onStorage);
  return () => {
    listeners.delete(listener);
    globalThis.removeEventListener?.('storage', onStorage);
  };
};

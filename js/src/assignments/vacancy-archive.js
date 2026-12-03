import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { readPrivateFormSource } from '../forms/private-source.js';
import { saveAcknowledgedRecord } from '../storage/acknowledged-record.js';
import { ensurePrivateDir, writeFileDurable } from '../storage/durable.js';
import { acquireStoreLock } from '../storage/store-lock.js';
import { decodeWire, encodeWire } from '../transport/lino.js';

const configured = new WeakMap();
const writes = new Map();
const snapshotPrefix = 'assignment-vacancy:';
const identities = /^(assignment-vacancy|vacancy-legacy):([a-f0-9]{64})$/u;
const maximumBytes = 2 * 1024 * 1024;
const failure = () =>
  Object.assign(new Error('Review the configured private vacancy archive.'), {
    code: 'jobs-vacancy-cache',
  });

export const vacancyArchivePath = (value, cwd = process.cwd()) => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw new Error('--vacancy-cache-dir requires a directory path.');
  }
  return path.resolve(cwd, value);
};

/** Configure an opened workspace from its host, once per lifetime. */
export const configureVacancyArchive = (store, directory) => {
  if (directory === undefined) {
    return;
  }
  const selected = directory === null ? null : vacancyArchivePath(directory);
  if (configured.has(store) && configured.get(store) !== selected) {
    throw failure();
  }
  configured.set(store, selected);
};

export const vacancyArchiveDirectory = (store) => configured.get(store);

const privateDirectory = async (directory, create = false) => {
  try {
    if (create) {
      await ensurePrivateDir(directory);
    }
    if (!(await fs.lstat(directory)).isDirectory()) {
      throw failure();
    }
    return await fs.realpath(directory);
  } catch (error) {
    if (error.code === 'ENOENT' && !create) {
      return null;
    }
    throw failure();
  }
};

const recordsDirectory = async (selected, create = false) => {
  const root = await privateDirectory(selected, create);
  return (
    root &&
    privateDirectory(path.join(root, '.meta-sovereign-vacancies'), create)
  );
};

const idFile = (id) => {
  const match = identities.exec(id);
  if (!match) {
    throw failure();
  }
  return `${match[1]}-${match[2]}.lino`;
};

const archiveRow = async (directory, id) => {
  const source = await readPrivateFormSource(
    directory,
    idFile(id),
    maximumBytes,
    failure
  );
  if (!source) {
    return null;
  }
  try {
    const row = decodeWire(source.data);
    if (row?.id !== id || row.version !== 1) {
      throw failure();
    }
    return row;
  } catch {
    throw failure();
  }
};

const existingArchive = (store) => {
  const selected = vacancyArchiveDirectory(store);
  return selected ? recordsDirectory(selected) : null;
};

const readRow = async (store, id, directory) =>
  (directory ? await archiveRow(directory, id) : null) ?? store.get(id);

export const readVacancyCacheRow = async (store, id) =>
  readRow(store, id, await existingArchive(store));

export const vacancyCacheRows = async (store) => {
  const rows = new Map(
    (
      await store.query(
        (row) => row.id?.startsWith(snapshotPrefix) && row.version === 1
      )
    ).map((row) => [row.id, row])
  );
  const directory = await existingArchive(store);
  if (directory) {
    const handle = await fs.opendir(directory);
    for await (const entry of handle) {
      const match = /^assignment-vacancy-([a-f0-9]{64})\.lino$/u.exec(
        entry.name
      );
      if (match) {
        const id = snapshotPrefix + match[1];
        const row = await archiveRow(directory, id);
        if (row) {
          rows.set(id, row);
        }
      }
    }
  }
  return [...rows.values()];
};

const writeRow = async (store, directory, id, change) => {
  const before = await readRow(store, id, directory);
  const next = change(before);
  if (!next || next === before) {
    return before;
  }
  if (directory) {
    const notation = encodeWire(next);
    if (next.id !== id || Buffer.byteLength(notation) > maximumBytes) {
      throw failure();
    }
    await writeFileDurable(path.join(directory, idFile(id)), notation, {
      tag: randomUUID(),
    });
  } else {
    await saveAcknowledgedRecord(store, next);
  }
  return next;
};

const archiveWrite = async (store, directory, id, change) => {
  const lock = await acquireStoreLock(directory, { exclusive: true });
  try {
    return await writeRow(store, directory, id, change);
  } finally {
    lock.release();
  }
};

/** Re-read inside the private archive's writer lock before storing a change. */
export const updateVacancyCache = async (store, id, change) => {
  const selected = vacancyArchiveDirectory(store);
  if (!selected) {
    return writeRow(store, null, id, change);
  }
  const directory = await recordsDirectory(selected, true);
  const previous = writes.get(directory) ?? Promise.resolve();
  const task = previous
    .catch(() => {})
    .then(() => archiveWrite(store, directory, id, change));
  writes.set(directory, task);
  try {
    return await task;
  } finally {
    if (writes.get(directory) === task) {
      writes.delete(directory);
    }
  }
};

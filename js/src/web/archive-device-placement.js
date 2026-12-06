import {
  CATALOG_VERSION,
  readCatalogRecords,
} from '../sources/archive/device-catalog.js';
import { parseMediaPath } from '../sources/archive/media-path.js';

export const ARCHIVE_CATALOG_CHANGED_EVENT = 'ms-archive-catalog-changed';

const fileEntry = (record) =>
  record?.kind === 'file' &&
  typeof record.path === 'string' &&
  parseMediaPath(record.path) &&
  Number.isSafeInteger(record.size) &&
  record.size >= 0;

const startsCatalog = (record) =>
  record?.kind === 'catalog' && record.version === CATALOG_VERSION;

const endsCatalog = (record, files) =>
  record?.kind === 'end' && record.files === files;

const keep = async (device, file, { origin, signal, automatic }) => {
  if (!device.supports(file)) {
    return 'skipped';
  }
  try {
    if (await device.has(file.path)) {
      return 'present';
    }
    if (automatic && (await device.excluded(file.path))) {
      return 'excluded';
    }
    const written = await device.save(
      file,
      new URL(file.path, origin).href,
      signal,
      {
        automatic,
      }
    );
    return written === false ? 'excluded' : 'saved';
  } catch (error) {
    signal.throwIfAborted();
    if (error?.name === 'QuotaExceededError') {
      throw error;
    }
    return 'failed';
  }
};

/** Leave verified copies in place so a new pass only fetches missing files. */
export const copyArchiveCatalog = async ({
  open,
  device,
  origin,
  signal,
  automatic = false,
}) => {
  const receipt = { saved: 0, present: 0, skipped: 0, failed: 0 };
  if (automatic) {
    receipt.excluded = 0;
  }
  try {
    const stream = await open(origin, signal);
    signal.throwIfAborted();
    if (!stream) {
      return { ...receipt, state: 'interrupted' };
    }
    let started = false;
    let ended = false;
    let files = 0;
    for await (const record of readCatalogRecords(
      stream.body,
      stream.type,
      signal
    )) {
      if (!started) {
        if (!startsCatalog(record)) {
          break;
        }
        started = true;
      } else if (ended) {
        return { ...receipt, state: 'interrupted' };
      } else if (fileEntry(record)) {
        const outcome = await keep(device, record, {
          origin,
          signal,
          automatic,
        });
        receipt[outcome] += 1;
        files += 1;
      } else if (endsCatalog(record, files)) {
        ended = true;
      } else {
        break;
      }
    }
    return { ...receipt, state: ended ? 'finished' : 'interrupted' };
  } catch (error) {
    const state = signal.aborted
      ? 'canceled'
      : error?.name === 'QuotaExceededError'
        ? 'full'
        : 'interrupted';
    return { ...receipt, state };
  }
};

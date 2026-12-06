import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { createArchiveDeviceCopy } from '../src/web/archive-device-copy.js';
import { copyArchiveCatalog } from '../src/web/archive-device-placement.js';
import { MAX_COPY_BYTES } from '../src/sources/archive/device-transfer.js';
import {
  catalogEncoding,
  encodeCatalogRecord,
} from '../src/sources/archive/device-catalog.js';

const origin = 'https://server.example.test';
const type = catalogEncoding('binary');
const start = { kind: 'catalog', version: 1 };
const end = (files) => ({ kind: 'end', files });
const bytes = Buffer.from('Archive attachment for this device');
const file = (contents, size = contents.length) => ({
  kind: 'file',
  path: `/api/media/facebook/${createHash('sha256').update(contents).digest('hex')}.txt`,
  size,
});
const first = file(bytes);
const second = file(Buffer.from('different contents'));
const large = file(Buffer.from('large'), MAX_COPY_BYTES + 1);
const streamRecords = (records) => async () => ({
  type,
  body: new globalThis.ReadableStream({
    start(controller) {
      const data = Buffer.concat(
        records.map((record) => encodeCatalogRecord(record, type))
      );
      // Split the first header and span subsequent frames within one chunk.
      controller.enqueue(data.subarray(0, 3));
      controller.enqueue(data.subarray(3));
      controller.close();
    },
  }),
});

test('copies verified bytes, reports failed and oversized files, and reuses saved copies', async () => {
  const entries = new Map();
  const reads = [];
  const device = createArchiveDeviceCopy({
    account: 1,
    subtle: webcrypto.subtle,
    store: {
      has: async (path) => entries.has(path),
      read: async (path) => entries.get(path),
      write: async (path, blob) => entries.set(path, blob),
    },
    fetchImpl: async (target) => {
      reads.push(target);
      return new globalThis.Response(
        target === origin + first.path ? bytes : Buffer.alloc(second.size)
      );
    },
  });
  const open = streamRecords([start, first, second, large, end(3)]);
  const copy = () =>
    copyArchiveCatalog({
      device,
      open,
      origin,
      signal: new globalThis.AbortController().signal,
    });
  assert.deepEqual(await copy(), {
    saved: 1,
    present: 0,
    skipped: 1,
    failed: 1,
    state: 'finished',
  });
  assert.equal(await (await device.read(first)).text(), String(bytes));
  assert.equal(await device.read(second), null);
  assert.deepEqual(await copy(), {
    saved: 0,
    present: 1,
    skipped: 1,
    failed: 1,
    state: 'finished',
  });
  assert.deepEqual(reads, [
    origin + first.path,
    origin + second.path,
    origin + second.path,
  ]);
});

test('preserves verified files on incomplete streams, quota exhaustion and a canceled read', async () => {
  const saved = [];
  const signal = new globalThis.AbortController().signal;
  const device = {
    supports: () => true,
    has: async () => false,
    save: async (entry) => {
      if (entry.path === second.path) {
        throw new globalThis.DOMException('device full', 'QuotaExceededError');
      }
      saved.push(entry.path);
    },
  };
  const copy = (records) =>
    copyArchiveCatalog({
      device,
      open: streamRecords(records),
      origin,
      signal,
    });
  assert.deepEqual(await copy([start, first]), {
    saved: 1,
    present: 0,
    skipped: 0,
    failed: 0,
    state: 'interrupted',
  });
  assert.equal((await copy([start, first, end(2)])).state, 'interrupted');
  assert.deepEqual(await copy([start, first, second, end(2)]), {
    saved: 1,
    present: 0,
    skipped: 0,
    failed: 0,
    state: 'full',
  });
  assert.deepEqual(saved, Array(3).fill(first.path));

  const abort = new globalThis.AbortController();
  let reading;
  let canceled = false;
  const began = new Promise((resolve) => {
    reading = resolve;
  });
  const body = new globalThis.ReadableStream(
    {
      pull() {
        reading();
      },
      cancel() {
        canceled = true;
      },
    },
    { highWaterMark: 0 }
  );
  const pending = copyArchiveCatalog({
    device,
    open: async () => ({ type, body }),
    origin,
    signal: abort.signal,
  });
  await began;
  abort.abort();
  assert.equal((await pending).state, 'canceled');
  assert.equal(canceled, true);
});

test('respects removal before and during automatic copying and permits manual placement', async () => {
  const saves = [];
  const device = {
    supports: () => true,
    has: async () => false,
    excluded: async (path) => path === first.path,
    save: async (entry, url, signal, { automatic }) => {
      saves.push(entry.path);
      return !automatic;
    },
  };
  const open = streamRecords([start, first, second, end(2)]);
  const copy = (automatic) =>
    copyArchiveCatalog({
      open,
      device,
      origin,
      signal: new globalThis.AbortController().signal,
      automatic,
    });
  assert.deepEqual(await copy(true), {
    saved: 0,
    present: 0,
    skipped: 0,
    failed: 0,
    excluded: 2,
    state: 'finished',
  });
  assert.deepEqual(saves, [second.path]);
  assert.equal((await copy(false)).saved, 2);
  assert.deepEqual(saves, [second.path, first.path, second.path]);
});

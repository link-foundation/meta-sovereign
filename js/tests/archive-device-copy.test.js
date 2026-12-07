import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { createArchiveDeviceCopy } from '../src/web/archive-device-copy.js';

const bytes = Buffer.from('Selected file');
const hash = createHash('sha256').update(bytes).digest('hex');
const item = {
  path: `/api/media/facebook/${hash}.pdf`,
  size: bytes.length,
  name: 'Selected report.pdf',
};
const url = `https://server.example.test${item.path}`;
const fixture = () => {
  const entries = new Map();
  return {
    subtle: webcrypto.subtle,
    store: {
      read: async (key) => entries.get(key),
      write: async (key, blob, details) =>
        entries.set(key, { ...blob, details }),
      remove: async (key) => entries.delete(key),
      list: async () => ({
        files: Array.from(entries, ([path, entry]) => ({
          path,
          ...entry.details,
        })),
        next: null,
      }),
    },
  };
};

test('keeps unique selected files, reuses local copies and reports failures', async () => {
  const secondBytes = Buffer.from('Another attachment');
  const second = {
    path: `/api/media/whatsapp/${createHash('sha256').update(secondBytes).digest('hex')}.txt`,
    size: secondBytes.length,
    name: 'another.txt',
  };
  const reads = [];
  const changed = [];
  let corrupt = true;
  const copy = createArchiveDeviceCopy({
    ...fixture(),
    account: 1,
    fetchImpl: async (target) => {
      reads.push(target);
      return new globalThis.Response(
        target === item.path
          ? bytes
          : corrupt
            ? Buffer.alloc(secondBytes.length)
            : secondBytes
      );
    },
  });
  const unsubscribe = copy.subscribe(item.path, () => changed.push(item.path));
  const selection = [item, second, item];
  const urlFor = async (path) => path;
  assert.deepEqual(await copy.saveSelection(selection, urlFor), {
    saved: 1,
    failed: 1,
  });
  assert.deepEqual(reads, [item.path, second.path]);
  assert.deepEqual(changed, [item.path]);
  assert.equal(await (await copy.read(item)).text(), String(bytes));
  assert.equal(await copy.read(second), null);
  corrupt = false;
  assert.deepEqual(await copy.saveSelection(selection, urlFor), {
    saved: 2,
    failed: 0,
  });
  assert.deepEqual(reads, [item.path, second.path, second.path]);
  assert.deepEqual(changed, [item.path]);
  assert.equal(await (await copy.read(second)).text(), String(secondBytes));
  await copy.removeSaved(item.path);
  assert.deepEqual(changed, [item.path, item.path]);
  unsubscribe();
  await copy.save(item, item.path);
  assert.deepEqual(changed, [item.path, item.path]);
});

test('bounds and cancels a selected batch before fetching', async () => {
  const copy = createArchiveDeviceCopy({
    ...fixture(),
    account: 1,
    fetchImpl: () => assert.fail('refused selections cannot fetch'),
  });
  const files = (count, size) =>
    Array.from({ length: count }, (_, n) => ({
      path: `/api/media/facebook/${n.toString(16).padStart(64, '0')}.pdf`,
      size,
    }));
  const obtainUrl = () => assert.fail('refused selections cannot resolve URLs');
  for (const selection of [files(26, 1), files(5, 16 * 1024 * 1024)]) {
    await assert.rejects(() => copy.saveSelection(selection, obtainUrl), {
      code: 'selection-size',
    });
  }
  await assert.rejects(
    () => copy.saveSelection([item], obtainUrl, globalThis.AbortSignal.abort()),
    { name: 'AbortError' }
  );
  assert.deepEqual((await copy.list()).files, []);
});

test('exports selected device copies in one bundle and restores them offline', async () => {
  const secondBytes = Buffer.from('Another attachment');
  const second = {
    path: `/api/media/whatsapp/${createHash('sha256').update(secondBytes).digest('hex')}.txt`,
    size: secondBytes.length,
    name: 'another.txt',
  };
  const source = fixture();
  const copy = createArchiveDeviceCopy({
    ...source,
    account: 1,
    fetchImpl: async (target) =>
      new globalThis.Response(target === url ? bytes : secondBytes),
  });
  await copy.save(item, url);
  await copy.save(second, second.path);
  const bundle = await copy.exportTransfers([item, second]);
  const restored = createArchiveDeviceCopy({
    ...fixture(),
    account: 2,
    fetchImpl: () => assert.fail('an offline transfer cannot fetch'),
  });
  assert.deepEqual(await restored.importTransfers([bundle]), {
    saved: 2,
    failed: [],
  });
  assert.equal(await (await restored.read(item)).text(), String(bytes));
  assert.equal(await (await restored.read(second)).text(), String(secondBytes));

  const truncated = new globalThis.File(
    [bundle.slice(0, -1)],
    'truncated.ms-attachments'
  );
  await restored.removeSaved(item.path);
  await restored.removeSaved(second.path);
  assert.deepEqual(await restored.importTransfers([truncated]), {
    saved: 0,
    failed: [truncated.name],
  });
  assert.deepEqual((await restored.list()).files, []);
  const altered = new globalThis.File(
    [bundle.slice(0, -1), 'X'],
    'altered.ms-attachments'
  );
  assert.deepEqual(await restored.importTransfers([altered]), {
    saved: 1,
    failed: [`${altered.name} #2`],
  });
  assert.equal(await (await restored.read(item)).text(), String(bytes));
  assert.equal(await restored.read(second), null);
  const canceled = globalThis.AbortSignal.abort();
  await assert.rejects(() => restored.importTransfers([bundle], canceled), {
    name: 'AbortError',
  });
  assert.equal(await restored.read(second), null);

  await assert.rejects(() => copy.exportTransfers([]), /transfer/);
  await assert.rejects(
    () => copy.exportTransfers(Array.from({ length: 26 }, () => item)),
    /transfer/
  );
});

test('copies exactly one verified file and removes only that copy', async () => {
  const context = fixture();
  const copy = createArchiveDeviceCopy({
    ...context,
    account: 1,
    fetchImpl: async (target, options) => {
      assert.equal(target, url);
      assert.equal(options.redirect, 'error');
      return new globalThis.Response(bytes, {
        headers: { 'content-type': 'text/html' },
      });
    },
  });
  assert.equal(await copy.read(item), null);
  await copy.save(item, url);
  const reopened = createArchiveDeviceCopy({ ...context, account: 1 });
  const result = await reopened.read(item);
  assert.equal(result.type, 'application/octet-stream');
  assert.equal(await result.text(), String(bytes));
  assert.equal(
    await reopened.read({ ...item, path: `${item.path}/other` }),
    null
  );
  await reopened.remove(item);
  assert.equal(await copy.read(item), null);
});

test('lists and opens kept attachments without chat metadata or server access', async () => {
  const context = fixture();
  const copy = createArchiveDeviceCopy({
    ...context,
    account: 1,
    fetchImpl: async () => new globalThis.Response(bytes),
  });
  await context.store.write(`/api/media/facebook/${'0'.repeat(64)}.pdf`, {
    bytes,
    type: 'application/octet-stream',
  });
  await copy.save(item, url);
  const offline = createArchiveDeviceCopy({
    ...context,
    account: 1,
    fetchImpl: async () => assert.fail('offline reads must not use the server'),
  });
  const { files, next } = await offline.list();
  assert.equal(next, null);
  assert.equal(files.length, 2);
  assert.equal(files[0].name, undefined);
  assert.deepEqual(files[1], {
    path: item.path,
    name: item.name,
    size: item.size,
  });
  assert.equal(
    await (await offline.openSaved(files[0].path)).text(),
    String(bytes)
  );
  assert.equal(await offline.openSaved('/api/media/../../private'), null);
  await offline.removeSaved(item.path);
  assert.equal(await offline.openSaved(item.path), null);
  assert.deepEqual((await offline.list()).files, [files[0]]);
});

test('rejects invalid metadata, altered media, oversized payloads and canceled saves', async () => {
  const context = fixture();
  const altered = Buffer.from('altered bytes');
  assert.equal(altered.length, bytes.length);
  const controller = new AbortController();
  const copy = createArchiveDeviceCopy({
    ...context,
    account: 1,
    fetchImpl: async (candidate) =>
      new globalThis.Response(candidate === url ? altered : bytes),
  });
  assert.equal(copy.supports({ ...item, size: 20 * 1024 * 1024 }), false);
  assert.equal(copy.supports({ ...item, omitted: true }), false);
  assert.equal(
    copy.supports({ ...item, path: '/api/media/../../private' }),
    false
  );
  await assert.rejects(() => copy.save(item, url), { code: 'integrity' });
  await assert.rejects(() => copy.save({ ...item, size: 1 }, url), {
    code: 'integrity',
  });
  controller.abort();
  await assert.rejects(
    () => copy.save(item, `${url}?abort`, controller.signal),
    {
      name: 'AbortError',
    }
  );
  assert.equal(await copy.read(item), null);
});

test('exports and restores one checked attachment without a server or chat history', async () => {
  const source = createArchiveDeviceCopy({
    ...fixture(),
    fetchImpl: async () => new globalThis.Response(bytes),
  });
  const destination = createArchiveDeviceCopy({
    ...fixture(),
    fetchImpl: async () => assert.fail('a transfer must work offline'),
  });
  await source.save(item, url);
  const transfer = await source.exportTransfer((await source.list()).files[0]);
  assert.deepEqual((await destination.list()).files, []);
  await destination.importTransfer(transfer);
  assert.deepEqual((await destination.list()).files, [item]);
  assert.equal(await (await destination.read(item)).text(), String(bytes));
  assert.equal(await (await source.read(item)).text(), String(bytes));
});

test('leaves the destination untouched when a transfer is altered or invalid', async () => {
  const copy = createArchiveDeviceCopy({
    ...fixture(),
    fetchImpl: async () => new globalThis.Response(bytes),
  });
  await copy.save(item, url);
  const transfer = await copy.exportTransfer(item);
  const destination = createArchiveDeviceCopy(fixture());
  const changed = new globalThis.Blob([transfer.slice(0, -1), 'X']);
  await assert.rejects(() => destination.importTransfer(changed), {
    code: 'integrity',
  });
  const path = '/api/media/../../private';
  const escaped = new globalThis.Blob([
    'MS-ATTACHMENT/1\n',
    JSON.stringify({ ...item, path }),
    '\n',
    bytes,
  ]);
  for (const invalid of [
    escaped,
    transfer.slice(0, -1),
    new globalThis.Blob(['html']),
  ]) {
    await assert.rejects(() => destination.importTransfer(invalid), {
      code: 'transfer',
    });
  }
  await assert.rejects(
    () =>
      destination.importTransfer({
        size: 32 * 1024 * 1024,
        slice: () => assert.fail('an oversized transfer must not be read'),
      }),
    { code: 'transfer' }
  );
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () => destination.importTransfer(transfer, controller.signal),
    {
      name: 'AbortError',
    }
  );
  assert.deepEqual((await destination.list()).files, []);
});

test('imports selected transfers offline and keeps successful writes when one fails', async () => {
  const secondBytes = Buffer.from('Another attachment');
  const secondHash = createHash('sha256').update(secondBytes).digest('hex');
  const second = {
    path: `/api/media/whatsapp/${secondHash}.png`,
    size: secondBytes.length,
    name: 'Another.png',
  };
  const source = createArchiveDeviceCopy({
    ...fixture(),
    fetchImpl: async (target) =>
      new globalThis.Response(target === url ? bytes : secondBytes),
  });
  await source.save(item, url);
  await source.save(second, second.path);
  const firstTransfer = await source.exportTransfer(item);
  const secondTransfer = await source.exportTransfer(second);
  const damaged = Object.assign(
    new globalThis.Blob([firstTransfer.slice(0, -1), 'X']),
    { name: 'damaged.ms-attachment' }
  );
  const local = fixture();
  const destination = createArchiveDeviceCopy({
    ...local,
    fetchImpl: async () => assert.fail('transfers must work offline'),
  });

  assert.deepEqual(
    await destination.importTransfers([
      firstTransfer,
      damaged,
      secondTransfer,
      firstTransfer,
    ]),
    { saved: 2, failed: ['damaged.ms-attachment'] }
  );
  assert.deepEqual((await destination.list()).files, [item, second]);
  assert.equal(await (await destination.read(item)).text(), String(bytes));
  assert.equal(
    await (await destination.read(second)).text(),
    String(secondBytes)
  );

  const controller = new AbortController();
  const stop = createArchiveDeviceCopy({
    ...local,
    store: {
      ...local.store,
      async write(...args) {
        await local.store.write(...args);
        controller.abort();
      },
    },
  });
  await assert.rejects(
    () =>
      stop.importTransfers(
        [
          firstTransfer,
          {
            size: 20,
            slice: () => assert.fail('cancelled batch read a second file'),
          },
        ],
        controller.signal
      ),
    { name: 'AbortError' }
  );
});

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

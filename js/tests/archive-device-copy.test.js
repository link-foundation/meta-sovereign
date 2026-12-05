import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { createArchiveDeviceCopy } from '../src/web/archive-device-copy.js';

const bytes = Buffer.from('Selected file');
const hash = createHash('sha256').update(bytes).digest('hex');
const item = { path: `/api/media/facebook/${hash}.pdf`, size: bytes.length };
const url = `https://server.example.test${item.path}`;
const fixture = () => {
  const entries = new Map();
  return {
    subtle: webcrypto.subtle,
    store: {
      read: async (key) => entries.get(key),
      write: async (key, blob) => entries.set(key, blob),
      remove: async (key) => entries.delete(key),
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

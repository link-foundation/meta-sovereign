import assert from 'node:assert/strict';
import { Blob } from 'node:buffer';
import test from 'node:test';
import {
  downloadDeviceFile,
  MAX_DEVICE_FILE_BYTES,
  readDeviceDownload,
} from '../src/web/device-file-download.js';

const bridge = (t, plugin) => {
  const previous = globalThis.Capacitor;
  t.after(() => {
    if (previous === undefined) {
      delete globalThis.Capacitor;
    } else {
      globalThis.Capacitor = previous;
    }
  });
  globalThis.Capacitor = {
    isNativePlatform: () => true,
    isPluginAvailable: (name) =>
      name === 'MetaSovereignDeviceFiles' && Boolean(plugin),
    Plugins: { MetaSovereignDeviceFiles: plugin },
  };
};

test('streams exact attachment bytes to the native picker in bounded chunks', async (t) => {
  const original = Buffer.alloc(128 * 1024 + 16, 255);
  const chunks = [];
  const calls = [];
  bridge(t, {
    begin: async ({ name, size }) => {
      assert.ok(Buffer.byteLength(name) <= 255);
      assert.match(name, /\.ms-attachment$/);
      assert.doesNotMatch(name, /[/\\]/);
      assert.equal(size, original.length);
      calls.push('begin');
      return { id: 'one' };
    },
    append: async ({ id, data }) => {
      assert.equal(id, 'one');
      chunks.push(Buffer.from(data, 'base64'));
    },
    save: async ({ id }) => {
      assert.equal(id, 'one');
      assert.deepEqual(
        chunks.map((chunk) => chunk.length),
        [128 * 1024, 16]
      );
      assert.deepEqual(Buffer.concat(chunks), original);
      calls.push('save');
      return { saved: false };
    },
    discard: async ({ id }) => {
      assert.equal(id, 'one');
      calls.push('discard');
    },
  });
  assert.equal(
    await downloadDeviceFile(
      new Blob([original]),
      `/${'界'.repeat(100)}.ms-attachment`,
      new AbortController().signal
    ),
    'canceled'
  );
  assert.deepEqual(calls, ['begin', 'save', 'discard']);
});

test('discards the staged native attachment when export is interrupted', async (t) => {
  const lifetime = new AbortController();
  const discard = t.mock.fn(async () => {});
  const save = t.mock.fn(async () => {});
  bridge(t, {
    begin: async () => ({ id: 'one' }),
    append: async () => lifetime.abort(),
    save,
    discard,
  });
  await assert.rejects(
    downloadDeviceFile(new Blob(['hello']), 'hello.txt', lifetime.signal),
    { name: 'AbortError' }
  );
  assert.equal(save.mock.callCount(), 0);
  assert.deepEqual(discard.mock.calls[0].arguments, [{ id: 'one' }]);
});

test('reports an unavailable native bridge without opening a browser download', async (t) => {
  bridge(t);
  await assert.rejects(
    downloadDeviceFile(
      new Blob(['hello']),
      'hello.txt',
      new AbortController().signal
    ),
    /Native document export is unavailable/
  );
});

test('reads only a complete binary response of the listed device download size', async () => {
  const { signal } = new AbortController();
  const body = (bytes, length) =>
    new globalThis.Response(bytes, {
      headers: {
        'content-type': 'application/octet-stream',
        'content-length': String(length),
      },
    });
  const bytes = new Uint8Array([0, 23, 255]);
  const complete = await readDeviceDownload(body(bytes, 3), 3, signal);
  assert.deepEqual(new Uint8Array(await complete.arrayBuffer()), bytes);
  await assert.rejects(
    readDeviceDownload(body(bytes, 4), 4, signal),
    /incomplete/
  );
  await assert.rejects(
    readDeviceDownload(body(bytes, 2), 2, signal),
    /exceeds/
  );
  await assert.rejects(
    readDeviceDownload(body(bytes, 3), 2, signal),
    /listed file/
  );
  await assert.rejects(
    readDeviceDownload(body(bytes, 3), MAX_DEVICE_FILE_BYTES + 1, signal),
    /listed file/
  );
});

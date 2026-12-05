import assert from 'node:assert/strict';
import { Blob } from 'node:buffer';
import test from 'node:test';
import { downloadDeviceFile } from '../src/web/device-file-download.js';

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
  await downloadDeviceFile(
    new Blob([original]),
    `/${'界'.repeat(100)}.ms-attachment`,
    new AbortController().signal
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

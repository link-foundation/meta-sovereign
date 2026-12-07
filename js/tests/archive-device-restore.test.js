import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { runCli } from '../src/cli/index.js';
import { startServer } from '../src/server/index.js';
import { createMemoryStore } from '../src/storage/universal.js';
import {
  LINO_BINARY,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import { createArchiveDeviceApi } from '../src/web/archive-device-api.js';

const transferFile = (name, value, body = value) => {
  const hash = createHash('sha256').update(value).digest('hex');
  const url = `/api/media/facebook/${hash}.txt`;
  const item = { name, size: Buffer.byteLength(value), path: url };
  return {
    url,
    transfer: Buffer.from(`MS-ATTACHMENT/1\n${JSON.stringify(item)}\n${body}`),
  };
};
const one = transferFile('one.txt', 'first evidence');
const two = transferFile('two.txt', 'second evidence');
const altered = transferFile('two.txt', 'second evidence', 'second changed!');
const bundle = (...files) =>
  Buffer.concat([
    Buffer.from(
      `MS-ATTACHMENTS/1\n${JSON.stringify(files.map((file) => file.transfer.length))}\n`
    ),
    ...files.map(({ transfer }) => transfer),
  ]);
const endpoint = '/api/archive/upload?source=device-attachments';

const withDirectory = async (run) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ms-device-restore-'));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

const withServer = (run) =>
  withDirectory(async (dir) => {
    const store = createMemoryStore();
    const server = await startServer({
      store,
      storeDir: dir,
      localUi: true,
      enableSync: false,
      enableHandlers: false,
      telegramAccount: false,
      automations: { scheduler: false },
      log: null,
      port: 0,
    });
    try {
      await run(`http://127.0.0.1:${server.port}`, store, dir);
    } finally {
      await server.close();
    }
  });

const upload = async (base, accept, body, headers = {}) => {
  const response = await fetch(base + endpoint, {
    method: 'POST',
    headers: { accept, 'content-type': 'application/octet-stream', ...headers },
    body,
  });
  assert.match(response.headers.get('content-type'), new RegExp(accept));
  return [response.status, await readWireResponse(response)];
};

test('default text and binary Lino restore only the verified device bytes', async () => {
  await withServer(async (base, store, dir) => {
    const before = await store.query(() => true);
    const status = await fetch(base + endpoint, {
      headers: { accept: LINO_TEXT },
    });
    assert.equal(status.status, 200);
    assert.deepEqual(await readWireResponse(status), {
      ok: true,
      deviceTransfer: 1,
    });
    assert.equal((await fetch(base + one.url)).status, 404);
    assert.deepEqual(await upload(base, LINO_TEXT, bundle(one, altered)), [
      200,
      { ok: true, saved: 1, failed: [{ part: 2, code: 'integrity' }] },
    ]);
    assert.equal(await (await fetch(base + one.url)).text(), 'first evidence');
    assert.equal((await fetch(base + two.url)).status, 404);
    assert.deepEqual(await upload(base, LINO_BINARY, bundle(one, two)), [
      200,
      { ok: true, saved: 2, failed: [] },
    ]);
    assert.equal(await (await fetch(base + two.url)).text(), 'second evidence');
    assert.deepEqual(await readdir(path.join(dir, 'uploads')), []);
    assert.deepEqual(await store.query(() => true), before);
  });
});

test('device restore refuses an unrelated browser origin and malformed transfers', async () => {
  await withServer(async (base, _store, dir) => {
    assert.equal(
      (
        await upload(base, LINO_TEXT, one.transfer, {
          origin: 'https://other.invalid',
        })
      )[0],
      403
    );
    assert.equal(
      (
        await upload(
          base,
          LINO_TEXT,
          Buffer.from('MS-ATTACHMENTS/1\n[9]\nsmall')
        )
      )[0],
      400
    );
    assert.equal((await upload(base, LINO_TEXT, altered.transfer))[0], 422);
    assert.equal((await fetch(base + one.url)).status, 404);
    assert.deepEqual(await readdir(path.join(dir, 'uploads')), []);
  });
});

test('CLI restores a portable transfer and preserves already confirmed files', async () => {
  await withDirectory(async (dir) => {
    const input = path.join(dir, 'device.ms-attachments');
    const logs = [];
    const run = () =>
      runCli(
        [
          'restore',
          '--device-attachments',
          `--file=${input}`,
          `--store=${dir}`,
        ],
        { log: (line) => logs.push(line) }
      );
    await writeFile(input, bundle(one, altered));
    assert.equal(await run(), 1);
    assert.deepEqual(JSON.parse(logs.at(-1)), {
      saved: 1,
      failed: [{ part: 2, code: 'integrity' }],
    });
    const first = path.join(dir, one.url.replace('/api/', ''));
    const before = await stat(first);
    await writeFile(input, bundle(one, two));
    assert.equal(await run(), 0);
    assert.deepEqual(JSON.parse(logs.at(-1)), { saved: 2, failed: [] });
    const after = await stat(first);
    assert.equal(after.mtimeMs, before.mtimeMs);
    assert.equal(after.ino, before.ino);
  });
});

test('the browser will not post to a different or unsupported destination', async () => {
  const requested = [];
  let origin = 'https://first.example.test';
  let available = true;
  const api = createArchiveDeviceApi({
    enabled: () => true,
    announceLocked: (response) => response,
    ensure: async () => ({
      origin,
      requests: {
        request: async (url, init) => {
          requested.push({ url, ...init });
          return {
            status: 200,
            json: () =>
              Promise.resolve({ ok: true, deviceTransfer: available ? 1 : 0 }),
          };
        },
      },
    }),
  });
  const { signal } = new globalThis.AbortController();
  const accepted = await api.archiveDeviceDestination(signal);
  origin = 'https://second.example.test';
  assert.equal(
    await api.restoreArchiveDevice(one.transfer, accepted, signal),
    null
  );
  assert.equal(requested.length, 1);
  origin = accepted;
  available = false;
  assert.equal(
    await api.restoreArchiveDevice(one.transfer, accepted, signal),
    null
  );
  available = true;
  await api.restoreArchiveDevice(one.transfer, accepted, signal);
  assert.deepEqual(
    requested.map(({ method }) => method ?? 'GET'),
    ['GET', 'GET', 'GET', 'POST']
  );
  assert.ok(
    requested.every(
      ({ url, redirect }) => url.startsWith(accepted) && redirect === 'error'
    )
  );
});

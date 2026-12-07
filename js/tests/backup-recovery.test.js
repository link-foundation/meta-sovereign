import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMemoryStore } from '../src/storage/universal.js';
import { startServer } from '../src/server/index.js';
import {
  encodeWire,
  LINO_BINARY,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import {
  makeBackup,
  restoreBackup,
  restoreBackupToDir,
  verifyBackup,
} from '../src/storage/backup.js';
import {
  MAX_DUMP_RECORD_BYTES,
  pruneRecoveryDumps,
  scanRecoveryDump,
} from '../src/storage/recovery-dump.js';
import { encodeLine } from 'lino-objects-codec';
import { createArchiveDeviceApi } from '../src/web/archive-device-api.js';
import {
  parseLinoRecords,
  applyLinoRecords,
} from '../src/storage/lino-store.js';

const directory = async (t) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ms-recovery-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  return dir;
};

const backup = async (t, options = {}) => {
  const archiveDir = await directory(t);
  const store = createMemoryStore();
  await store.put({ id: 'note:1', tokens: [], text: 'before' });
  return makeBackup(store, {
    archiveDir,
    recoveryFormats: ['text', 'binary'],
    ...options,
  });
};

test(
  'streams only independently recoverable Lino dumps from the open workspace',
  { timeout: 15_000 },
  async (t) => {
    const made = await backup(t, { passphrase: 'fixture recovery passphrase' });
    const archiveDir = path.dirname(made.file);
    const storeDir = await directory(t);
    const server = await startServer({
      store: createMemoryStore(),
      storeDir,
      archiveDir,
      port: 0,
      tls: false,
      enableSync: false,
      enableHandlers: false,
      telegramAccount: false,
      automations: { scheduler: false },
      backups: { intervalHours: 0 },
      log: null,
    });
    const base = `http://127.0.0.1:${server.port}`;
    const lo = { accept: LINO_TEXT };
    const download = (name, init = {}) =>
      fetch(`${base}/api/backups/file?${new URLSearchParams({ file: name })}`, {
        ...init,
        headers: { ...lo, ...init.headers },
      });
    try {
      const listing = await readWireResponse(
        await fetch(`${base}/api/backups`, { headers: lo })
      );
      assert.deepEqual(
        listing
          .filter((entry) => entry.downloadable)
          .map((entry) => entry.format)
          .sort(),
        ['binary', 'text']
      );
      for (const dump of made.recovery) {
        const name = path.basename(dump.file);
        const expected = await fs.readFile(dump.file);
        const response = await download(name);
        assert.equal(response.status, 200);
        assert.equal(
          response.headers.get('content-disposition'),
          `attachment; filename="${name}"`
        );
        assert.equal(
          response.headers.get('cache-control'),
          'private, no-store'
        );
        assert.equal(
          response.headers.get('content-type'),
          'application/octet-stream'
        );
        assert.equal(
          response.headers.get('content-length'),
          String(expected.length)
        );
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
        const head = await download(name, { method: 'HEAD' });
        assert.equal(head.status, 200);
        assert.equal(
          head.headers.get('content-length'),
          String(expected.length)
        );
        assert.equal((await head.arrayBuffer()).byteLength, 0);
      }
      const good = path.basename(made.recovery[0].file);
      const invalid = 'recovery-wrong-content.lino';
      await fs.writeFile(path.join(archiveDir, invalid), 'Different file');
      const refused = [invalid, `../${good}`, path.basename(made.file)];
      if (process.platform !== 'win32') {
        const symbolic = 'recovery-symbolic.lino';
        await fs.symlink(
          made.recovery[0].file,
          path.join(archiveDir, symbolic)
        );
        refused.push(symbolic);
        const files = await readWireResponse(
          await fetch(`${base}/api/backups`, { headers: lo })
        );
        assert.equal(
          files.find((entry) => entry.file === symbolic)?.format,
          'text'
        );
        assert.notEqual(
          files.find((entry) => entry.file === symbolic)?.downloadable,
          true
        );
      }
      for (const name of refused) {
        const response = await download(name);
        assert.equal(response.status, 404);
        await response.body?.cancel();
      }
      const external = await download(good, {
        headers: {
          origin: 'https://other.invalid',
          'sec-fetch-site': 'cross-site',
        },
      });
      assert.equal(external.status, 403);
      await external.body?.cancel();
      for (const [action, input] of [
        ['set', { passcode: 'test passcode' }],
        ['lock', {}],
      ]) {
        const response = await fetch(`${base}/api/passcode/${action}`, {
          method: 'POST',
          headers: { ...lo, 'content-type': LINO_TEXT },
          body: encodeWire(input, LINO_TEXT),
        });
        assert.equal(response.status, 200);
        await response.body?.cancel();
      }
      const locked = await download(good);
      assert.equal(locked.status, 423);
      await locked.body?.cancel();
    } finally {
      await server.close();
    }
  }
);

test(
  'restores a selected recovery dump only after complete verification',
  { timeout: 15_000 },
  async (t) => {
    const made = await backup(t, { passphrase: 'fixture recovery passphrase' });
    const storeDir = await directory(t);
    const store = createMemoryStore();
    const server = await startServer({
      store,
      storeDir,
      port: 0,
      tls: false,
      enableSync: false,
      enableHandlers: false,
      telegramAccount: false,
      automations: { scheduler: false },
      backups: { intervalHours: 0 },
      log: null,
    });
    const url = `http://127.0.0.1:${server.port}/api/archive/upload?source=recovery-dump`;
    const upload = (accept, body, headers = {}) =>
      fetch(url, {
        method: 'POST',
        headers: {
          accept,
          'content-type': 'application/octet-stream',
          ...headers,
        },
        body,
      });
    try {
      const unrelated = { id: 'note:other', text: 'keep this record' };
      const changed = { id: 'note:1', text: 'current target value' };
      await store.put(unrelated);
      for (const [dump, accept] of made.recovery.map((file, index) => [
        file,
        [LINO_TEXT, LINO_BINARY][index],
      ])) {
        const capability = await fetch(url, { headers: { accept } });
        assert.equal(capability.status, 200);
        assert.deepEqual(await readWireResponse(capability), {
          ok: true,
          recoveryRestore: 1,
        });
        await store.put(changed);
        const bytes = await fs.readFile(dump.file);
        const corrupt = await upload(accept, bytes.subarray(0, -1));
        assert.equal(corrupt.status, 400);
        assert.equal(
          (await readWireResponse(corrupt)).code,
          'bad-recovery-dump'
        );
        assert.deepEqual(await store.get(changed.id), changed);
        const restored = await upload(accept, bytes);
        assert.equal(restored.status, 200);
        assert.deepEqual(await readWireResponse(restored), {
          ok: true,
          recoveryRestore: 1,
          format: dump.format,
          restored: 1,
        });
        assert.equal((await store.get(changed.id)).text, 'before');
        assert.deepEqual(await store.get(unrelated.id), unrelated);
      }
      const encrypted = await upload(LINO_TEXT, await fs.readFile(made.file));
      assert.equal(encrypted.status, 400);
      await encrypted.body?.cancel();
      const otherOrigin = await upload(
        LINO_TEXT,
        await fs.readFile(made.recovery[0].file),
        {
          origin: 'https://other.invalid',
        }
      );
      assert.equal(otherOrigin.status, 403);
      await otherOrigin.body?.cancel();
      assert.deepEqual(await fs.readdir(path.join(storeDir, 'uploads')), []);
    } finally {
      await server.close();
    }
  }
);

test('does not upload a recovery dump after the selected destination changes', async () => {
  let origin = 'https://first.example.test';
  let available = true;
  const requests = [];
  const api = createArchiveDeviceApi({
    enabled: () => true,
    announceLocked: (response) => response,
    ensure: async () => ({
      origin,
      requests: {
        request: async (url, init) => {
          requests.push({ url, ...init });
          return {
            status: 200,
            json: async () => ({
              ok: true,
              recoveryRestore: available ? 1 : 0,
            }),
          };
        },
      },
    }),
  });
  const { signal } = new globalThis.AbortController();
  const destination = await api.recoveryRestoreDestination(signal);
  const bytes = new globalThis.Blob(['fixture']);
  assert.equal(destination, origin);
  origin = 'https://second.example.test';
  assert.equal(
    await api.restoreRecoveryUpload(bytes, destination, signal),
    null
  );
  assert.equal(requests.length, 1);
  origin = destination;
  available = false;
  assert.equal(
    await api.restoreRecoveryUpload(bytes, destination, signal),
    null
  );
  available = true;
  await api.restoreRecoveryUpload(bytes, destination, signal);
  assert.deepEqual(
    requests.map(({ method }) => method ?? 'GET'),
    ['GET', 'GET', 'GET', 'POST']
  );
  assert.ok(
    requests.every(
      ({ url, redirect }) =>
        new URL(url).origin === destination && redirect === 'error'
    )
  );
  assert.equal(requests.at(-1).body, bytes);
});

test(
  'one backup produces independently restorable text and binary recovery dumps',
  { timeout: 10_000 },
  async (t) => {
    const archiveDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ms-recovery-'));
    t.after(() => fs.rm(archiveDir, { recursive: true, force: true }));
    const store = createMemoryStore();
    const record = {
      id: 'msg:recovery',
      tokens: ['message'],
      text: 'Hello\n世界',
      amount: 1e18,
      nested: [null, { empty: [] }],
      optional: undefined,
      nonfinite: [NaN, Infinity, -Infinity],
    };
    await store.put(record);
    await store.put({
      id: 'secret:session',
      tokens: [],
      value: 'never in plain dumps',
    });
    const made = await makeBackup(store, {
      archiveDir,
      recoveryFormats: ['text', 'binary'],
      passphrase: 'test archive passphrase',
    });
    assert.equal(made.recovery?.length, 2);
    for (const dump of made.recovery) {
      const restored = createMemoryStore();
      assert.equal(await restoreBackup(restored, dump.file), 1);
      assert.deepEqual(await restored.get(record.id), record);
      assert.equal(await restored.get('secret:session'), null);
      assert.equal(dump.secrets, 'excluded');
      assert.equal(dump.secretsExcluded, 1);
      assert.equal(
        (await fs.readFile(dump.file)).includes('never in plain dumps'),
        false
      );
    }
  }
);

test(
  'truncation, changed bytes and data after the trailer never mutate the target',
  { timeout: 10_000 },
  async (t) => {
    const made = await backup(t);
    for (const dump of made.recovery) {
      const original = await fs.readFile(dump.file);
      const changed = Buffer.from(original);
      changed[Math.floor(changed.length / 2)] ^= 1;
      for (const bytes of [
        original.subarray(0, -1),
        changed,
        Buffer.concat([original, Buffer.from('extra')]),
      ]) {
        await fs.writeFile(dump.file, bytes);
        const target = createMemoryStore();
        const sentinel = { id: 'note:1', tokens: [], text: 'unchanged' };
        await target.put(sentinel);
        await assert.rejects(restoreBackup(target, dump.file));
        assert.deepEqual(await target.query(), [sentinel]);
        assert.equal(await verifyBackup(dump.file), false);
      }
      await fs.writeFile(dump.file, original);
      assert.equal(await verifyBackup(dump.file, { full: true }), true);
    }
  }
);

test(
  'streamed log updates and tombstones replay in order without querying the live store',
  { timeout: 10_000 },
  async (t) => {
    const dir = await directory(t);
    const logFile = path.join(dir, 'data.lino');
    const records = [
      { id: 'note:1', tokens: [], text: 'old' },
      { id: 'note:2', tokens: [], text: 'delete me' },
      { id: 'note:1', tokens: [], text: 'new' },
      { id: 'note:2', '~deleted': true },
      { id: 'secret:old', '~deleted': true },
    ];
    await fs.writeFile(
      logFile,
      records.map((obj) => `${encodeLine({ obj })}\n`).join('')
    );
    const made = await makeBackup(
      {
        logFile,
        query: () => {
          throw new Error('must stream');
        },
      },
      { archiveDir: dir, recoveryFormats: ['text', 'binary'] }
    );
    for (const dump of made.recovery) {
      const target = createMemoryStore();
      await restoreBackup(target, dump.file);
      assert.deepEqual(await target.query(), [records[2]]);
      assert.equal((await scanRecoveryDump(dump.file)).lines, 4);
    }
  }
);

test(
  'binary declared length is bounded before payload allocation',
  { timeout: 5000 },
  async (t) => {
    const dir = await directory(t);
    const file = path.join(dir, 'oversized.lino.bin');
    const header = Buffer.alloc(4);
    header.writeUInt32BE(MAX_DUMP_RECORD_BYTES + 1);
    await fs.writeFile(
      file,
      Buffer.concat([Buffer.from('MSDUMP1B\n'), header])
    );
    await assert.rejects(scanRecoveryDump(file), /4 MiB/);
  }
);

test(
  'a failed dump pair leaves older recovery points intact and no partial new pair',
  { timeout: 10_000 },
  async (t) => {
    const made = await backup(t);
    const archiveDir = path.dirname(made.file);
    const store = createMemoryStore();
    await store.put({
      id: 'too-large',
      tokens: [],
      value: 'x'.repeat(MAX_DUMP_RECORD_BYTES),
    });
    await assert.rejects(
      makeBackup(store, { archiveDir, recoveryFormats: ['text', 'binary'] }),
      /4 MiB/
    );
    const files = await fs.readdir(archiveDir);
    assert.deepEqual(
      files.filter((file) => file.startsWith('recovery-')).sort(),
      made.recovery.map((dump) => path.basename(dump.file)).sort()
    );
    assert.equal(
      files.some((file) => file.endsWith('.tmp')),
      false
    );
  }
);

test(
  'retention keeps N of each format and preserves older files if the newest is broken',
  { timeout: 10_000 },
  async (t) => {
    const dir = await directory(t);
    const store = createMemoryStore();
    await store.put({ id: 'note:1', tokens: [] });
    const made = [];
    for (let day = 1; day <= 3; day += 1) {
      made.push(
        await makeBackup(store, {
          archiveDir: dir,
          now: new Date(`2026-11-0${day}T00:00:00Z`),
          recoveryFormats: ['text', 'binary'],
        })
      );
    }
    const newest = made[2].recovery[0].file;
    const original = await fs.readFile(newest);
    await fs.writeFile(newest, original.subarray(0, -1));
    const pruned = await pruneRecoveryDumps({ archiveDir: dir, keep: 1 });
    assert.equal(
      pruned.length,
      2,
      'binary pruned, corrupt text point preserved'
    );
    assert.ok(pruned.every((file) => file.endsWith('.bin')));
    await fs.writeFile(newest, original);
    assert.equal(
      (await pruneRecoveryDumps({ archiveDir: dir, keep: 1 })).length,
      2
    );
    assert.equal(
      (await fs.readdir(dir)).filter((file) => file.startsWith('recovery-'))
        .length,
      2
    );
  }
);

test(
  'both dump formats atomically replace a closed folder and carry its existing secrets',
  { timeout: 10_000 },
  async (t) => {
    const made = await backup(t);
    for (const dump of made.recovery) {
      const dir = await directory(t);
      const log = path.join(dir, 'data.lino');
      const secret = {
        id: 'secret:local',
        tokens: [],
        value: 'keep local credential',
      };
      await fs.writeFile(log, `${encodeLine({ obj: secret })}\n`);
      await assert.rejects(restoreBackupToDir(dump.file, dir), {
        code: 'BACKUP_TARGET_NOT_EMPTY',
      });
      await restoreBackupToDir(dump.file, dir, { replace: true });
      const records = applyLinoRecords(
        parseLinoRecords(await fs.readFile(log, 'utf8'))
      );
      assert.deepEqual(
        records.find((r) => r.id === secret.id),
        secret
      );
      assert.equal(records.find((r) => r.id === 'note:1').text, 'before');
      assert.ok(
        (await fs.readdir(dir)).some((file) =>
          file.startsWith('data.lino.before-restore-')
        )
      );
    }
  }
);

import assert from 'node:assert/strict';
import test from 'node:test';
import { createLocalStorageDriver } from '../src/storage/browser-store.js';
import { restoreBrowserDump } from '../src/storage/browser-recovery-restore.js';
import { openCausalBrowserStore } from '../src/storage/open-browser-store.js';
import { CURRENT_SCHEMA } from '../src/storage/migrations/index.js';
import {
  RECOVERY_MAGIC,
  encodeRecoveryPacket,
  recoveryManifest,
  recoverySha256,
} from '../src/storage/recovery-packets.js';
import { snapshotLocks, snapshotStorage } from './helpers/snapshot-locks.mjs';
import { createLocalRecoveryApi } from '../src/web/local-recovery-dump.js';

const setup = async () => {
  const storage = snapshotStorage();
  const locks = snapshotLocks();
  const driver = createLocalStorageDriver(storage, 'snapshot', { locks });
  const store = await openCausalBrowserStore({ driver });
  return { driver, store, storage };
};
const options = () => ({
  signal: new AbortController().signal,
  maxBytes: 64 * 1024 * 1024,
});
const dump = async (
  records,
  { format = 'binary', schema = CURRENT_SCHEMA } = {}
) => {
  const packet = (value) => encodeRecoveryPacket(value, format);
  const body = new globalThis.Blob([
    RECOVERY_MAGIC[format],
    packet(recoveryManifest({ schema: { version: schema } })),
    ...records.map((value) => packet({ kind: 'record', value })),
  ]);
  return new globalThis.Blob([
    body,
    packet({
      kind: 'end',
      lines: records.length,
      sha256: await recoverySha256(await body.arrayBuffer()),
    }),
  ]);
};

test('browser recovery CAS preserves overlapping writes and becomes live after refresh', async (t) => {
  const { driver, store } = await setup();
  t.after(() => store.close());
  const initial = { id: 'note:present', body: 'present', vc: { fixture: 3 } };
  await store.put(initial);
  await store.put({ id: 'secret:local', body: 'retained' });
  const recovery = await dump(
    [
      { id: 'note:history', body: 'first' },
      { id: 'note:history', body: 'last' },
      { id: 'note:physical-delete', body: 'discarded' },
      { id: 'note:physical-delete', '~deleted': true },
      { id: 'note:present', body: 'older', vc: { fixture: 1 } },
      { id: 'note:causal-delete', __msSyncDeleted: 1, vc: { fixture: 9 } },
    ],
    { format: 'text', schema: CURRENT_SCHEMA - 1 }
  );
  const save = driver.save.bind(driver);
  let conflicted = false;
  const competing = {
    ...driver,
    save: async (...args) => {
      if (!conflicted) {
        conflicted = true;
        await store.put({ id: 'note:other-tab', body: 'keep' });
      }
      return save(...args);
    },
  };
  assert.deepEqual(await restoreBrowserDump(competing, recovery, options()), {
    restored: 2,
  });
  assert.equal(conflicted, true);
  await store.refresh();
  assert.equal((await store.get('note:present')).body, 'present');
  assert.equal((await store.get('note:other-tab')).body, 'keep');
  assert.equal((await store.get('note:history')).body, 'last');
  assert.equal(await store.get('note:physical-delete'), null);
  assert.equal(await store.get('note:causal-delete'), null);
  const snapshot = await driver.load();
  assert.equal(
    snapshot.links.find((record) => record.id === 'note:causal-delete')
      .__msSyncDeleted,
    1
  );
  assert.equal((await store.get('secret:local')).body, 'retained');
  assert.deepEqual(await restoreBrowserDump(driver, recovery, options()), {
    restored: 0,
  });
});

test('invalid input, interrupted admission and disk refusal leave the current root intact', async (t) => {
  const { driver, store, storage } = await setup();
  t.after(() => store.close());
  await store.put({ id: 'note:existing', body: 'keep' });
  const before = storage.getItem('snapshot');
  const records = [{ id: 'note:incoming', body: 'preserve' }];
  const valid = await dump(records);
  const cases = [
    [valid.slice(0, -1), 'BACKUP_INVALID'],
    [await dump(records, { schema: CURRENT_SCHEMA + 1 }), 'BACKUP_TOO_NEW'],
    [
      await dump([...records, { id: 'secret:refused', value: 'sample' }]),
      'BACKUP_INVALID',
    ],
    [
      await dump([...records, { id: 'note:nonfinite', body: NaN }]),
      'BACKUP_BROWSER_VALUE',
    ],
  ];
  for (const [file, code] of cases) {
    await assert.rejects(restoreBrowserDump(driver, file, options()), { code });
    assert.equal(storage.getItem('snapshot'), before);
  }
  const controller = new AbortController();
  const aborted = {
    ...driver,
    async load() {
      controller.abort();
      return driver.load();
    },
  };
  await assert.rejects(
    restoreBrowserDump(aborted, valid, {
      ...options(),
      signal: controller.signal,
    }),
    { name: 'AbortError' }
  );
  const refused = {
    ...driver,
    save: async () => {
      throw new Error('fixture quota');
    },
  };
  await assert.rejects(
    restoreBrowserDump(refused, valid, options()),
    /fixture quota/
  );
  assert.equal(storage.getItem('snapshot'), before);
  assert.equal(await store.get('note:incoming'), null);
});

test('connected copy uses the confirmed workspace and rejects a replaced binding', async (t) => {
  const { driver, store, storage } = await setup();
  t.after(() => store.close());
  const source = 'https://archive.example.test';
  const note = { id: 'note:copy', body: 'saved on the device' };
  const blob = await dump([note]);
  const file = {
    file: 'recovery.lino.bin',
    downloadable: true,
    format: 'binary',
    size: blob.size,
  };
  let binding = { origin: source, driver, store };
  let replacesBinding = true;
  const requested = [];
  const api = createLocalRecoveryApi(
    async () => binding,
    () => true,
    {
      canReadRemote: () => true,
      recoveryFile: async (name, signal, origin) => {
        requested.push({ name, signal, origin });
        if (replacesBinding) {
          binding = { ...binding };
        }
        return new globalThis.Response(blob, {
          headers: {
            'content-type': 'application/octet-stream',
            'content-length': String(blob.size),
          },
        });
      },
    }
  );
  const { signal } = options();
  const before = storage.getItem('snapshot');
  assert.equal(await api.recoveryCopyOrigin(), source);
  assert.equal(
    await api.copyRecoveryToDevice(file, 'https://other.example.test', signal),
    null
  );
  assert.deepEqual(requested, []);
  assert.equal(await api.copyRecoveryToDevice(file, source, signal), null);
  assert.equal(storage.getItem('snapshot'), before);
  replacesBinding = false;
  assert.deepEqual(await api.copyRecoveryToDevice(file, source, signal), {
    restored: 1,
    refreshRequired: false,
  });
  assert.deepEqual(requested, [
    { name: file.file, signal, origin: source },
    { name: file.file, signal, origin: source },
  ]);
  assert.equal((await store.get(note.id)).body, note.body);
});

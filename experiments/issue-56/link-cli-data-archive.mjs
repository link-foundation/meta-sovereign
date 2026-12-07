import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { makeBackup, restoreBackupToDir } from '../../js/src/storage/backup.js';
import { decodeArchive } from '../../js/src/storage/doublets-archive.js';
import { openDualStore } from '../../js/src/storage/dual-store.js';

const run = promisify(execFile);
const clink = process.env.CLINK_BIN ?? 'clink';
const directory = await mkdtemp(join(tmpdir(), 'meta-sovereign-clink-data-'));
const record = {
  id: 'note:round-trip',
  tokens: ['note', 'example'],
  text: 'Hello\n世界 🌐',
  metadata: { reviewed: false, values: [null, 12.5] },
};

try {
  const liveDir = join(directory, 'live');
  const live = await openDualStore(liveDir);
  let backup;
  let written;
  try {
    await live.put(record);
    written = await live.get(record.id);
    assert.deepEqual(written, { ...record, vc: written.vc });
    assert.deepEqual(Object.values(written.vc), [1]);
    await live.flush();
    backup = await makeBackup(live, {
      archiveDir: join(directory, 'archives'),
      recoveryFormats: ['text', 'binary'],
    });
  } finally {
    await live.close();
  }

  const snapshot = join(liveDir, 'data.bin');
  const database = join(directory, 'snapshot.links');
  const exported = join(directory, 'clink-export.bin');
  await run(clink, ['--db', database, '--import-binary', snapshot]);
  await run(clink, ['--db', database, '--export-binary', exported]);

  const sourceRecords = decodeArchive(await readFile(snapshot));
  const exportedRecords = decodeArchive(await readFile(exported));
  const byId = (records) => new Map(records.map((link) => [link.id, link]));
  assert.deepEqual(byId(sourceRecords).get(record.id), written);
  assert.deepEqual(byId(exportedRecords), byId(sourceRecords));
  console.log(
    `clink imported and re-exported all ${sourceRecords.length} snapshot records`
  );

  assert.equal(backup.recovery.length, 2);
  for (const [index, dump] of backup.recovery.entries()) {
    const restoredDir = join(directory, `restored-${index}`);
    await restoreBackupToDir(dump.file, restoredDir);
    const restored = await openDualStore(restoredDir);
    try {
      assert.deepEqual(await restored.get(record.id), written);
    } finally {
      await restored.close();
    }
    console.log(`Recovered the fixture through ${dump.format} Links Notation`);
  }
} finally {
  await rm(directory, { recursive: true, force: true });
}

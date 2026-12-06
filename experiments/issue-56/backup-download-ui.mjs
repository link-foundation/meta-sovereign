import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../../js/src/server/index.js';
import { makeBackup } from '../../js/src/storage/backup.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

const directory = await mkdtemp(join(tmpdir(), 'meta-sovereign-recovery-ui-'));
const archiveDir = join(directory, 'archives');
const store = createMemoryStore();
const note = { id: 'note:recovery', body: 'Portable recovery fixture' };
const verifyRestore = process.argv.includes('--restore');
let server;
try {
  await store.put(note);
  await makeBackup(store, { archiveDir, recoveryFormats: ['text', 'binary'] });
  if (verifyRestore) {
    await store.put({ ...note, body: 'Current target value' });
  }
  server = await startServer({
    store,
    storeDir: directory,
    archiveDir,
    backups: { intervalHours: 0 },
    localUi: true,
    enableSync: false,
    enableHandlers: false,
    telegramAccount: false,
    automations: { scheduler: false },
    port: 0,
    log: null,
  });
  console.log(`http://127.0.0.1:${server.port}/#backup`);
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  if (verifyRestore) {
    console.log(
      JSON.stringify({
        restored: (await store.get(note.id)).body === note.body,
      })
    );
  }
} finally {
  await server?.close();
  await rm(directory, { recursive: true, force: true });
}

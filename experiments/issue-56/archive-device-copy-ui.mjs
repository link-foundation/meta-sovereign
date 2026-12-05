// Run this fixture separately from the app. It has no provider connections.
import { rm } from 'node:fs/promises';
import { startServer } from '../../js/src/server/index.js';
import { makeArchiveMediaFixture } from '../../js/tests/helpers/archive-media-fixture.mjs';

const { dir, store } = await makeArchiveMediaFixture();
let server;
try {
  server = await startServer({
    store,
    storeDir: dir,
    localUi: true,
    enableSync: false,
    enableHandlers: false,
    telegramAccount: false,
    automations: { scheduler: false },
    port: 0,
    log: null,
  });
  console.log(`http://127.0.0.1:${server.port}`);
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
} finally {
  await server?.close();
  await rm(dir, { recursive: true, force: true });
}

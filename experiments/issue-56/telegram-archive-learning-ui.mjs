// Isolated UI fixture for Telegram Desktop archive ownership and reply evidence.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPreviousModule } from './previous-module.mjs';

const before = process.argv.includes('--before');
if (before) {
  loadPreviousModule('06925f48', 'js/src/sources/telegram.js');
}

const { importInto } = await import('../../js/src/sources/index.js');
const { startServer } = await import('../../js/src/server/index.js');
const { createMemoryStore } = await import('../../js/src/storage/universal.js');
const store = createMemoryStore();
const row = (id, fromId, from, text, fields = {}) => ({
  id,
  type: 'message',
  from,
  from_id: fromId,
  date_unixtime: String(1796000000 + id),
  text,
  ...fields,
});
await importInto(store, 'telegram', {
  personal_information: { user_id: 123 },
  chats: {
    list: [
      {
        id: 700,
        name: 'Archive conversation',
        type: 'personal_chat',
        messages: [
          row(1, 'user456', 'Morgan', 'Where are you based?'),
          row(2, 'user123', 'Alex', 'Berlin.', {
            reply_to_message_id: 1,
            edited_unixtime: '1796000150',
          }),
          row(3, 'user123', 'Alex', 'Available remotely.'),
        ],
      },
    ],
  },
});

const dir = await mkdtemp(join(tmpdir(), 'telegram-archive-ui-'));
let server;
try {
  server = await startServer({
    store,
    storeDir: dir,
    localUi: true,
    port: 0,
    enableSync: false,
    enableHandlers: false,
    telegramAccount: false,
    automations: { scheduler: false },
    log: null,
  });
  console.log(
    JSON.stringify({ origin: `http://127.0.0.1:${server.port}`, before })
  );
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
    process.stdin.once('data', resolve);
  });
} finally {
  await server?.close();
  await rm(dir, { recursive: true, force: true });
  process.stdin.pause();
  console.log(JSON.stringify({ resourcesClosed: true }));
}

// Synthetic inbox for inspecting the workspace on an isolated local port.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

const dir = await mkdtemp(join(tmpdir(), 'workspace-preview-'));
// Use a deterministic test executable. Never invoke a real agent or provider.
process.env.MS_AGENT_WORKSPACE = dir;
process.env.MS_AGENT_COMMANDER = join(dir, 'start-agent');
await writeFile(
  process.env.MS_AGENT_COMMANDER,
  `#!/usr/bin/env node
console.log(JSON.stringify({status:'settled',success:true,choices:[{message:{role:'assistant',content:'Test reply from the workspace fixture.'}}]}));
`,
  { mode: 0o700 }
);
const store = createMemoryStore();
const chats = [
  [
    'telegram',
    '111',
    'Ada',
    'Can you review the project notes before our next call?',
  ],
  ['telegram', '222', 'Support', 'What can I help you with?'],
  [
    'email',
    'team@example.test',
    'Studio',
    'The updated design is ready to review.',
  ],
  ['telegram', '333', 'Sam', 'I added the agenda to our shared folder.'],
];
for (const [index, [source, chat, name, body]] of chats.entries()) {
  await store.put({
    id: `msg:${source}:${chat}:1`,
    source,
    chat,
    chatName: name,
    chatType: 'user',
    sender: chat,
    senderName: name,
    body,
    timestamp: new Date(Date.now() - (index + 1) * 60000).toISOString(),
    raw: { id: 1 },
  });
}
const handle = await startServer({
  localUi: true,
  port: 0,
  storeDir: dir,
  store,
  enableSync: false,
  enableHandlers: false,
  telegramAccount: false,
  log: null,
  automations: { scheduler: false, send: async () => ({ via: 'fixture' }) },
});
console.log(`http://127.0.0.1:${handle.port}`);
process.once('SIGINT', async () => {
  await handle.close();
  await rm(dir, { recursive: true, force: true });
});

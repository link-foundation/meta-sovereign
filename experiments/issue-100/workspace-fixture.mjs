// Synthetic inbox for inspecting the workspace on an isolated local port.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

export const workspaceFixture = async () => {
  const saved = { ...process.env };
  const dir = await mkdtemp(join(tmpdir(), 'workspace-preview-'));
  // Use a deterministic test executable. Never invoke a real agent or provider.
  process.env.MS_AGENT_WORKSPACE = dir;
  process.env.MS_AGENT_TOOLS = 'codex';
  process.env.MS_AGENT_COMMANDER = join(dir, 'start-agent');
  await writeFile(
    process.env.MS_AGENT_COMMANDER,
    `#!/usr/bin/env node
const prompt = require('node:fs').readFileSync(process.argv[process.argv.indexOf('--prompt-file') + 1],'utf8');
const content = prompt.startsWith('Translate the request') ? 'gap 4px' : 'Test reply from the workspace fixture.';
console.log(JSON.stringify({status:'settled',success:true,choices:[{message:{role:'assistant',content}}]}));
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
  await store.put({
    id: 'read:email:team@example.test',
    tokens: ['read', 'email', 'team@example.test'],
    kind: 'read',
    source: 'email',
    chat: 'team@example.test',
    inboxMaxId: 0,
    unreadTopId: 1,
    unreadCount: 1,
  });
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
  return {
    base: `http://127.0.0.1:${handle.port}`,
    async close() {
      await handle.close();
      for (const key of [
        'MS_AGENT_WORKSPACE',
        'MS_AGENT_COMMANDER',
        'MS_AGENT_TOOLS',
      ]) {
        if (saved[key] === undefined) {
          delete process.env[key];
        } else {
          process.env[key] = saved[key];
        }
      }
      await rm(dir, { recursive: true, force: true });
    },
  };
};
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const fixture = await workspaceFixture();
  console.log(fixture.base);
  process.once('SIGINT', fixture.close);
}

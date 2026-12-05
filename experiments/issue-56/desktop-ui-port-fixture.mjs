import { EventEmitter } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { startDesktop } from '../../js/electron/main.js';
import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

const directory = await mkdtemp(join(tmpdir(), 'desktop-ui-port-browser-'));
const input = createInterface({ input: process.stdin });
const instances = new Map();
const origins = new Set();
const serve = (options = {}) =>
  startServer({
    port: 0,
    ...options,
    host: '127.0.0.1',
    tls: false,
    store: createMemoryStore(),
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    localUi: true,
    log: null,
    automations: { scheduler: false },
  });
const launch = async (label, argv) => {
  const app = new EventEmitter();
  app.getPath = () => directory;
  app.whenReady = async () => {};
  class BrowserWindow extends EventEmitter {
    show() {}
    async loadURL(url) {
      origins.add(new URL(url).origin);
      console.log(JSON.stringify({ label, url }));
    }
  }
  instances.set(
    label,
    await startDesktop({
      argv,
      configuration: { cwd: directory, globalDir: directory, env: {} },
      electronLoader: async () => ({ app, BrowserWindow }),
      updaterLoader: async () => null,
      serverLoader: async () => ({ startServer: serve }),
    })
  );
};
const close = async (label) => {
  const lifecycle = instances.get(label);
  if (lifecycle) {
    await lifecycle.close();
    lifecycle.dispose();
    instances.delete(label);
  }
};

let data;
try {
  await launch('previous-origin', ['--port=0']);
  await launch('new-origin', ['--port=0']);
  await launch('remembered-origin', []);
  data = await serve({ allowOrigins: [...origins] });
  console.log(
    JSON.stringify({ label: 'data', url: `http://127.0.0.1:${data.port}` })
  );
  for await (const line of input) {
    if (line === 'restart') {
      await close('remembered-origin');
      await launch('remembered-origin', []);
    }
    if (line === 'quit') {
      break;
    }
  }
} finally {
  input.close();
  for (const label of instances.keys()) {
    await close(label);
  }
  await data?.close();
  await rm(directory, { recursive: true, force: true });
}

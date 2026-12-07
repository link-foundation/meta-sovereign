import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';

const startFixture = (options = {}) =>
  startServer({
    port: 0,
    host: '127.0.0.1',
    tls: false,
    store: createMemoryStore(),
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    localUi: true,
    log: null,
    automations: { scheduler: false },
    ...options,
  });

const app = await startFixture();
const local = `http://127.0.0.1:${app.port}`;
try {
  const data = await startFixture({ allowOrigins: [local] });
  console.log(
    JSON.stringify({ local, backend: `http://127.0.0.1:${data.port}` })
  );
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
  await data.close();
} finally {
  await app.close();
}

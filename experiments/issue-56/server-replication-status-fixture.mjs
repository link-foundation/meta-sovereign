import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getCACertificates, setDefaultCACertificates } from 'node:tls';
import { startServer } from '../../js/src/server/index.js';

const directory = await mkdtemp(join(tmpdir(), 'ms-server-peer-ui-'));
const defaultCAs = getCACertificates();
const common = {
  enableHandlers: false,
  automations: { scheduler: false },
  localUi: true,
  log: null,
};
let remote;
let local;
let stopping;
let shutdown;
const control = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/disconnect') {
    res.writeHead(404).end();
    return;
  }
  stopping ??= remote.close();
  await stopping;
  res.writeHead(204).end();
});

try {
  remote = await startServer({
    ...common,
    storeDir: join(directory, 'remote'),
    tls: true,
  });
  setDefaultCACertificates([
    ...defaultCAs,
    await readFile(remote.tls.certPath, 'utf8'),
  ]);
  local = await startServer({
    ...common,
    storeDir: join(directory, 'local'),
    syncPeer: `wss://127.0.0.1:${remote.port}/ws`,
  });
  control.listen(0, '127.0.0.1');
  await once(control, 'listening');
  console.log(
    JSON.stringify({
      local: `http://127.0.0.1:${local.port}`,
      remote: `https://127.0.0.1:${remote.port}`,
      control: `http://127.0.0.1:${control.address().port}`,
    })
  );
  await new Promise((resolve) => {
    shutdown = resolve;
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  });
} finally {
  if (shutdown) {
    process.off('SIGINT', shutdown);
    process.off('SIGTERM', shutdown);
  }
  control.close();
  await local?.close();
  await (stopping ?? remote?.close());
  setDefaultCACertificates(defaultCAs);
  await rm(directory, { recursive: true, force: true });
}

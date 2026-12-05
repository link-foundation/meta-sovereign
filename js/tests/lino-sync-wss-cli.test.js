import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startServer } from '../src/server/index.js';
import { canShareTlsPort } from '../src/server/local-tls.js';
import { workerArgs } from '../src/server/worker-client.js';
import { openDualStore } from '../src/storage/index.js';
import { waitFor } from './helpers/wait-for.js';

const cli = fileURLToPath(new URL('../bin/meta-sovereign.js', import.meta.url));
const execute = promisify(execFile);

test(
  'sync-connect replicates both ways over certificate-verified WSS',
  {
    skip: !canShareTlsPort() && 'The local TLS listener requires Node',
    timeout: 15_000,
  },
  async () => {
    const root = await mkdtemp(join(tmpdir(), 'ms-wss-cli-'));
    const clientDir = join(root, 'client');
    const fromServer = { id: 'replica:tls-server', tokens: ['private link'] };
    const fromClient = { id: 'replica:tls-client', tokens: ['另一台设备'] };
    let handle;
    let running;
    const invoke = (url, ca) =>
      execute(
        process.execPath,
        [
          ...workerArgs(cli),
          'sync-connect',
          `--store=${clientDir}`,
          `--url=${url}`,
          '--sync-format=binary',
        ],
        {
          env: {
            ...process.env,
            NODE_EXTRA_CA_CERTS: ca ?? '',
            NODE_TLS_REJECT_UNAUTHORIZED: '1',
          },
          timeout: 9_000,
        }
      );
    const putClientRecord = async () => {
      const store = await openDualStore(clientDir);
      try {
        await store.put(fromClient);
      } finally {
        await store.close();
      }
    };
    try {
      await putClientRecord();
      handle = await startServer({
        port: 0,
        tls: true,
        storeDir: join(root, 'server'),
        log: null,
        enableHandlers: false,
        automations: { scheduler: false },
      });
      assert.ok(
        handle.tls?.certPath,
        'HTTPS listener with isolated TLS identity'
      );
      await handle.store.put(fromServer);
      const url = `wss://127.0.0.1:${handle.port}/ws`;
      await assert.rejects(invoke(url), /websocket handshake rejected/);
      assert.equal(await handle.store.get(fromClient.id), null);
      await assert.rejects(invoke(url.replace('wss:', 'ws:')), /wss:\/\//);
      running = invoke(url, handle.tls.certPath);
      await Promise.race([
        running.then(() => assert.fail('CLI exited before reconciliation')),
        waitFor(async () => Boolean(await handle.store.get(fromClient.id)), {
          timeoutMs: 4000,
          what: 'the client record received by the TLS server',
        }),
      ]);
      await waitFor(
        async () =>
          (await readFile(join(clientDir, 'data.lino'), 'utf8')).includes(
            fromServer.id
          ),
        {
          timeoutMs: 2000,
          what: 'the server record persisted by the TLS client',
        }
      );
      await handle.close();
      handle = undefined;
      const { stdout } = await running;
      assert.ok(stdout.includes(`sync client connected to ${url}`));
      const reopened = await openDualStore(clientDir);
      try {
        assert.deepEqual(
          (await reopened.get(fromServer.id))?.tokens,
          fromServer.tokens
        );
        assert.deepEqual(
          (await reopened.get(fromClient.id))?.tokens,
          fromClient.tokens
        );
      } finally {
        await reopened.close();
      }
    } finally {
      await handle?.close();
      await running?.catch(() => {});
      await rm(root, { recursive: true, force: true });
    }
  }
);

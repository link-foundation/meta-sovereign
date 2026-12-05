import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { serveOptions } from '../src/cli/server-options.js';
import { canShareTlsPort } from '../src/server/local-tls.js';
import { clearPasscode } from '../src/server/passcode.js';
import { startServer } from '../src/server/index.js';
import { waitFor } from './helpers/wait-for.js';

const testOptions = {
  enableHandlers: false,
  automations: { scheduler: false },
  log: null,
  jsonCompatibility: true,
};

const passcode = async (server, action, body) => {
  const response = await fetch(
    `http://127.0.0.1:${server.port}/api/passcode/${action}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
  assert.equal(response.status, 200);
};

const waitForLink = (server, id) =>
  waitFor(() => server.store.get(id), { timeoutMs: 2000, what: id });

const status = async (server, query) => {
  const response = await fetch(
    `http://127.0.0.1:${server.port}/api/status${query}`
  );
  assert.equal(response.status, 200);
  return response.json();
};

test('serve accepts only explicit secure replication endpoints', () => {
  assert.equal(serveOptions({}).syncPeer, undefined);
  assert.equal(serveOptions({ 'sync-peer': 'none' }).syncPeer, null);
  for (const address of [
    'ws://localhost:8787/ws',
    'wss://user@localhost:8787/ws',
    'wss://localhost:8787/rtc',
  ]) {
    assert.throws(() => serveOptions({ 'sync-peer': address }), /--sync-peer/);
  }
});

test(
  'serve replicates the running archive to a trusted server and stops on lock',
  {
    skip: !canShareTlsPort() && 'The local TLS listener requires Node',
    timeout: 12_000,
  },
  async () => {
    const { getCACertificates, setDefaultCACertificates } =
      await import('node:tls');
    const directory = await mkdtemp(join(tmpdir(), 'ms-server-peer-'));
    const localDir = join(directory, 'local');
    const defaultCAs = getCACertificates();
    let local;
    let remote;
    try {
      remote = await startServer({
        ...testOptions,
        storeDir: join(directory, 'remote'),
        tls: true,
      });
      const url = `wss://127.0.0.1:${remote.port}/ws`;
      const remoteCert = await readFile(remote.tls.certPath, 'utf8');
      setDefaultCACertificates([...defaultCAs, remoteCert]);
      await remote.store.put({ id: 'replica:history', tokens: ['one'] });
      local = await startServer({
        ...testOptions,
        ...serveOptions({ 'sync-peer': url }, { defaultTls: false }),
        storeDir: localDir,
      });

      assert.deepEqual((await waitForLink(local, 'replica:history')).tokens, [
        'one',
      ]);
      assert.equal((await status(local, '?sync=1')).syncPeer, 'connected');
      assert.equal(
        (await status(local, '?probe=1&sync=1')).syncPeer,
        undefined
      );
      assert.equal((await status(remote, '?sync=1')).syncPeer, undefined);
      await local.store.put({ id: 'replica:live', tokens: ['two'] });
      assert.deepEqual((await waitForLink(remote, 'replica:live')).tokens, [
        'two',
      ]);

      const proof = { passcode: 'fixture-only-passcode' };
      await passcode(local, 'set', proof);
      await passcode(local, 'lock', {});
      await waitFor(() => remote.sync.socketCount() === 0, {
        timeoutMs: 2000,
        what: 'the locked replica to disconnect',
      });
      await remote.store.put({ id: 'replica:offline', tokens: ['three'] });
      assert.equal(await local.store.get('replica:offline'), null);
      await passcode(local, 'unlock', proof);
      assert.deepEqual((await waitForLink(local, 'replica:offline')).tokens, [
        'three',
      ]);

      await passcode(local, 'lock', {});
      await waitFor(() => remote.sync.socketCount() === 0, {
        timeoutMs: 2000,
        what: 'the replica to disconnect again',
      });
      assert.equal(clearPasscode(localDir), true);
      await waitFor(() => remote.sync.socketCount() === 1, {
        timeoutMs: 6500,
        what: 'the replica to reconnect after clearing the passcode file',
      });
      await remote.close();
      remote = undefined;
      await waitFor(
        async () => (await status(local, '?sync=1')).syncPeer === 'waiting',
        {
          timeoutMs: 2000,
          what: 'the outbound connection to drop before retrying',
        }
      );
    } finally {
      await local?.close();
      await remote?.close();
      setDefaultCACertificates(defaultCAs);
      await rm(directory, { recursive: true, force: true });
    }
  }
);

test(
  'three data servers replicate history and live records in both directions',
  {
    skip: !canShareTlsPort() && 'The local TLS listener requires Node',
    timeout: 12_000,
  },
  async () => {
    const { getCACertificates, setDefaultCACertificates } =
      await import('node:tls');
    const directory = await mkdtemp(join(tmpdir(), 'ms-server-topology-'));
    const defaultCAs = getCACertificates();
    const servers = [];
    const start = async (name, destination) => {
      const server = await startServer({
        ...testOptions,
        storeDir: join(directory, name),
        tls: true,
        syncPeer: destination && `wss://127.0.0.1:${destination.port}/ws`,
      });
      servers.push(server);
      return server;
    };

    try {
      const first = await start('first');
      const firstCert = await readFile(first.tls.certPath, 'utf8');
      setDefaultCACertificates([...defaultCAs, firstCert]);
      const history = { id: 'replica:topology-history', tokens: ['earlier'] };
      await first.store.put(history);
      const middle = await start('middle', first);
      const middleCert = await readFile(middle.tls.certPath, 'utf8');
      setDefaultCACertificates([...defaultCAs, firstCert, middleCert]);

      await waitForLink(middle, history.id);
      const last = await start('last', middle);
      assert.deepEqual(
        (await waitForLink(last, history.id)).tokens,
        history.tokens
      );

      const live = { id: 'replica:topology-live', tokens: ['later'] };
      await last.store.put(live);
      assert.deepEqual((await waitForLink(first, live.id)).tokens, live.tokens);
      assert.deepEqual(
        (await waitForLink(middle, live.id)).tokens,
        live.tokens
      );

      const reply = { id: 'replica:topology-reply', tokens: ['new reply'] };
      await first.store.put(reply);
      assert.deepEqual(
        (await waitForLink(last, reply.id)).tokens,
        reply.tokens
      );
    } finally {
      for (const server of servers.reverse()) {
        await server.close();
      }
      setDefaultCACertificates(defaultCAs);
      await rm(directory, { recursive: true, force: true });
    }
  }
);

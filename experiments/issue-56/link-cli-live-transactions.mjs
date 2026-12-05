import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { startClinkServer } from '../../js/src/storage/clink.js';

const run = promisify(execFile);
const clink = process.env.CLINK_BIN ?? 'clink';
const directory = await mkdtemp(join(tmpdir(), 'meta-sovereign-clink-live-'));
const localDb = join(directory, 'command.links');
const serverDb = join(directory, 'server.links');
const sync = ['--commit-mode', 'sync'];
const points = ['probe-one', 'probe-two'];
const query = `(() (${points.map((name) => `(${name}: ${name} ${name})`).join(' ')}))`;

const transactions = async (db) => {
  const { stdout } = await run(clink, ['--db', db, '--log']);
  const rows = stdout.trim().split('\n');
  const ids = rows.map((row) => row.split('\t')[3]);
  assert(
    ids.every((id) => /^[\da-f]{32}$/i.test(id)),
    stdout
  );
  return { rows: rows.length, transactions: new Set(ids).size };
};

let child;
let childClosed;
let server;
try {
  await run(clink, ['--db', localDb, ...sync, query]);
  const local = await transactions(localDb);
  assert.equal(local.transactions, 1);
  console.log('Command-line query:', local);

  server = await startClinkServer({
    bin: clink,
    db: serverDb,
    spawnImpl(bin, args) {
      child = spawn(bin, [...args, ...sync]);
      child.stderr.resume();
      childClosed = new Promise((resolve) => child.once('close', resolve));
      return child;
    },
  });
  const changes = await server.query(query);
  assert.deepEqual(changes.map(({ after }) => after?.id).sort(), points);

  // Terminate only our disposable fixture immediately after the receipt.
  child.kill('SIGKILL');
  await childClosed;
  const { stdout } = await run(clink, ['--db', serverDb, ...sync, '--links']);
  assert.deepEqual(
    stdout.trim().split('\n').sort(),
    points.map((name) => `(${name}: ${name} ${name})`)
  );
  console.log('Both acknowledged links survived abrupt server termination');
  const live = await transactions(serverDb);
  console.log('Live query:', live);
  assert.equal(live.transactions, 1, 'A wire query should commit as one batch');
} finally {
  await server?.close();
  child?.kill();
  await childClosed;
  await rm(directory, { recursive: true, force: true });
}

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  decodeArchive,
  encodeArchive,
} from '../../js/src/storage/doublets-archive.js';

const run = promisify(execFile);
const clink = process.env.CLINK_BIN ?? 'clink';
const directory = await mkdtemp(join(tmpdir(), 'meta-sovereign-clink-import-'));
const database = join(directory, 'records.links');
const input = join(directory, 'batch.bin');
const output = join(directory, 'export.bin');
const invalidInput = join(directory, 'invalid.lino');
const first = { id: 'note:original', text: 'Before', vc: { fixture: 1 } };
const second = { id: 'note:independent', text: 'Retain', vc: { fixture: 2 } };
const updated = { ...first, text: 'After 🌐', vc: { fixture: 3 } };

const importBatch = async (records, additionalOptions = []) => {
  await writeFile(input, encodeArchive(records));
  await run(clink, [
    '--db',
    database,
    '--commit-mode',
    'sync',
    '--import-binary',
    input,
    ...additionalOptions,
  ]);
};

const readRecords = async () => {
  await run(clink, ['--db', database, '--export-binary', output]);
  const records = decodeArchive(await readFile(output));
  assert.equal(records.length, 2);
  return new Map(records.map((record) => [record.id, record]));
};

try {
  await importBatch([first, second]);
  await importBatch([updated]);
  const expected = new Map([
    [first.id, updated],
    [second.id, second],
  ]);
  assert.deepEqual(await readRecords(), expected);
  console.log(
    'Incremental binary import updated the named record and retained its neighbour'
  );

  await writeFile(invalidInput, '(');
  await assert.rejects(importBatch([first], ['--import', invalidInput]), {
    code: 1,
  });
  assert.deepEqual(await readRecords(), expected);
  console.log(
    'A later invalid text import rolled back the preceding binary update'
  );
} finally {
  await rm(directory, { recursive: true, force: true });
}

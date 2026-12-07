import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { acquireStoreLock, LOCK_FILE } from '../src/storage/store-lock.js';

test(
  'an unpublished owner cannot yield an exclusive lease',
  { timeout: 5000 },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'store-unpublished-owner-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = join(dir, LOCK_FILE);
    await writeFile(file, '', { flag: 'wx' });

    await assert.rejects(
      async () => {
        const lease = await acquireStoreLock(dir, { exclusive: true });
        lease.release();
      },
      { code: 'STORE_LOCKED' }
    );
    assert.equal(await readFile(file, 'utf8'), '');

    await rm(file);
    const lease = await acquireStoreLock(dir, { exclusive: true });
    t.after(lease.release);
    assert.equal(await readFile(file, 'utf8'), `${process.pid}\n`);
  }
);

test(
  'simultaneous exclusive requests from one process admit exactly one owner',
  { timeout: 5000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'store-exclusive-race-'));
    let results = [];
    try {
      results = await Promise.allSettled([
        acquireStoreLock(dir, { exclusive: true }),
        acquireStoreLock(dir, { exclusive: true }),
      ]);
      assert.equal(
        results.filter((result) => result.status === 'fulfilled').length,
        1
      );
      assert.equal(
        results.find((result) => result.status === 'rejected')?.reason.code,
        'STORE_LOCKED'
      );
    } finally {
      for (const result of results) {
        if (result.status === 'fulfilled') {
          await result.value.release();
        }
      }
      await rm(dir, { recursive: true, force: true });
    }
  }
);

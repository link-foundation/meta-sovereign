import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARCHIVE_CATALOG_CHANGED_EVENT } from '../src/web/archive-device-placement.js';
import { createArchivePlacementPolicy } from '../src/web/archive-placement-policy.js';
import { LOCKED_EVENT } from '../src/web/passcode.js';

const source = 'https://archive.example.test';
const another = 'https://other.example.test';
const fixture = (copy) => {
  const target = new globalThis.EventTarget();
  const values = new Map();
  const storage = () => ({
    getItem: (key) => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  });
  const create = () =>
    createArchivePlacementPolicy({
      target,
      storage,
      copy,
      device: {},
      allowed: () => true,
    });
  let bound = source;
  const api = {
    serverOrigin: async () => bound,
    openArchiveCatalog: () => null,
  };
  return {
    api,
    create,
    selectServer: (origin) => {
      bound = origin;
    },
    wake: (type) => target.dispatchEvent(new globalThis.Event(type)),
  };
};

const when = (policy, check) =>
  new Promise((resolve) => {
    const update = () => {
      const state = policy.snapshot();
      if (check(state)) {
        stop();
        resolve(state);
      }
    };
    const stop = policy.subscribe(update);
    update();
  });

test('allows startup and import scans only for an explicitly selected source', async () => {
  const calls = [];
  const context = fixture(async ({ origin, automatic }) => {
    calls.push(origin);
    assert.equal(automatic, true);
    return { state: 'finished', saved: calls.length };
  });
  const policy = context.create();
  const stop = policy.watch(context.api);
  try {
    assert.equal(policy.snapshot().source, null);
    context.wake('online');
    assert.deepEqual(calls, []);
    assert.equal(policy.setSource(source), true);
    await when(policy, (state) => state.receipt?.saved === 1);
    context.selectServer(another);
    context.wake(ARCHIVE_CATALOG_CHANGED_EVENT);
    await when(policy, (state) => !state.pending);
    assert.deepEqual(calls, [source]);
    context.selectServer(source);
    context.wake(ARCHIVE_CATALOG_CHANGED_EVENT);
    await when(policy, (state) => state.receipt?.saved === 2);
  } finally {
    stop();
  }
  const restarted = context.create();
  const close = restarted.watch(context.api);
  try {
    await when(restarted, (state) => state.receipt?.saved === 3);
    assert.deepEqual(calls, [source, source, source]);
  } finally {
    close();
  }
});

test('cancels work on lock or disable and ignores its late result', async () => {
  let started;
  const counts = [];
  const context = fixture(async ({ signal }) => {
    counts.push(signal);
    started?.();
    if (!signal.aborted) {
      await new Promise((resolve) =>
        signal.addEventListener('abort', resolve, { once: true })
      );
    }
    return { state: 'canceled', saved: 1 };
  });
  const policy = context.create();
  const stop = policy.watch(context.api);
  try {
    let copying = new Promise((resolve) => {
      started = resolve;
    });
    policy.setSource(source);
    await copying;
    context.wake(LOCKED_EVENT);
    await when(policy, (state) => state.receipt?.state === 'canceled');
    assert.equal(counts[0].aborted, true);
    copying = new Promise((resolve) => {
      started = resolve;
    });
    context.wake('online');
    await copying;
    policy.setSource(null);
    assert.equal(counts[1].aborted, true);
    await Promise.resolve();
    context.wake(ARCHIVE_CATALOG_CHANGED_EVENT);
    assert.deepEqual(policy.snapshot(), {
      source: null,
      pending: false,
      receipt: null,
    });
    assert.equal(counts.length, 2);
  } finally {
    stop();
  }
});

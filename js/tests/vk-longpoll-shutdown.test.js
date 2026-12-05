import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { createVkLongPoll } from '../src/sources/vk-longpoll.js';

test('VK Long Poll shutdown drains readiness without starting another wait or request', async () => {
  for (const connected of [false, true]) {
    let reportReady;
    let beginReading;
    const reading = new Promise((resolve) => {
      beginReading = resolve;
    });
    const readiness = new Promise((resolve) => {
      reportReady = resolve;
    });
    const calls = [];
    const poll = createVkLongPoll({
      ready: () => {
        beginReading();
        return readiness;
      },
      context: () => {
        calls.push('provider');
        throw new Error('Unexpected provider request');
      },
      sleep: async (ms) => calls.push(ms),
      startDelayMs: 1,
      idleMs: 30_000,
    });
    poll.start();
    await reading;
    const stopped = poll.stop();
    reportReady(connected);
    await stopped;
    assert.deepEqual(calls, [1]);
  }
});

test('stopping one VK Long Poll leaves another poll’s startup delay intact', async () => {
  let reads = 0;
  const first = createVkLongPoll({ startDelayMs: 30_000 });
  const other = createVkLongPoll({
    startDelayMs: 30_000,
    ready: async () => {
      reads++;
      return false;
    },
  });
  first.start();
  other.start();
  try {
    await first.stop();
    await setImmediate();
    assert.equal(reads, 0);
    assert.equal(other.running, true);
  } finally {
    await other.stop();
  }
});

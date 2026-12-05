import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  setBrowserPeerSyncEnabled,
  watchBrowserPeerSync,
} from '../src/web/connection-prefs.js';
import { attachWebRtcSync } from '../src/web/webrtc-sync.js';

test('browser peer sync responds to saved preferences and stops with the page', (t) => {
  const events = new globalThis.EventTarget();
  const values = new Map();
  let canWrite = true;
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      if (!canWrite) {
        throw new Error('Storage write refused');
      }
      values.set(key, value);
    },
  };
  const overrides = {
    localStorage: storage,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
  };
  for (const [key, value] of Object.entries(overrides)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (previous) {
        Object.defineProperty(globalThis, key, previous);
      } else {
        delete globalThis[key];
      }
    });
  }
  const activity = [];
  const open = () => {
    activity.push('open');
    return { close: () => activity.push('close') };
  };
  const first = new AbortController();
  watchBrowserPeerSync(open, first.signal);
  assert.deepEqual(activity, ['open']);

  canWrite = false;
  assert.equal(setBrowserPeerSyncEnabled(false), false);
  assert.deepEqual(activity, ['open']);
  canWrite = true;
  assert.equal(setBrowserPeerSyncEnabled(false), true);
  assert.deepEqual(activity, ['open', 'close']);

  const second = new AbortController();
  const reopened = watchBrowserPeerSync(open, second.signal);
  assert.deepEqual(activity, ['open', 'close']);

  // A different tab changes localStorage. Other storage events are harmless.
  const [preferenceKey] = values.keys();
  values.set(preferenceKey, 'false');
  events.dispatchEvent(new globalThis.Event('storage'));
  events.dispatchEvent(new globalThis.Event('storage'));
  assert.deepEqual(activity, ['open', 'close', 'open', 'open']);
  first.abort();
  reopened.close();
  second.abort();
  events.dispatchEvent(new globalThis.Event('storage'));
  watchBrowserPeerSync(open, first.signal);
  assert.deepEqual(activity, [
    'open',
    'close',
    'open',
    'open',
    'close',
    'close',
  ]);
});

test('stopping a signaling session releases its store subscription', () => {
  const active = new Set();
  const store = {
    subscribe(handler) {
      active.add(handler);
      return () => active.delete(handler);
    },
  };
  let latestSocket;
  class Socket extends globalThis.EventTarget {
    constructor() {
      super();
      latestSocket = this;
    }

    close() {
      this.dispatchEvent(new globalThis.Event('close'));
    }
  }
  const attach = () =>
    attachWebRtcSync({
      store,
      origin: 'http://127.0.0.1:8000',
      RTCPeerConnection: class {},
      WebSocketImpl: Socket,
    });
  const first = attach();
  assert.equal(active.size, 1);
  first.close();
  assert.equal(active.size, 0);
  const second = attach();
  assert.equal(active.size, 1);
  latestSocket.close();
  assert.equal(active.size, 0);
  second.close();
  assert.equal(active.size, 0);
});

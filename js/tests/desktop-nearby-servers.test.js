import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  attachNearbyServers,
  browseNearbyServers,
  NEARBY_SERVERS_CHANNEL,
} from '../electron/nearby-servers.js';

const service = '_meta-sovereign._tcp.local';
const pointer = (name, ttl = 120) => ({
  type: 'PTR',
  name: service,
  data: `${name}.${service}`,
  ttl,
});
const text = (name, origin) => ({
  type: 'TXT',
  name: `${name}.${service}`,
  data: [Buffer.from(`origin=${origin}`)],
  ttl: 30,
});

const discoveryFixture = () => {
  const socket = new EventEmitter();
  const events = [];
  socket.query = (name, type) =>
    events.push([name, typeof type === 'function' ? 'results' : type]);
  socket.destroy = (done) => {
    events.push('destroy');
    done();
  };
  return {
    events,
    loadDns: async () => () => socket,
    packet: (answers = [], additionals = []) =>
      socket.emit('response', { answers, additionals }),
    fail: (error) => socket.emit('error', error),
  };
};

test('desktop browse validates the service and bounds advertised results', async () => {
  const fixture = discoveryFixture();
  const search = browseNearbyServers({ ...fixture, durationMs: 2 });
  await Promise.resolve();
  fixture.packet([pointer('First')]);
  fixture.packet([text('First', 'HTTPS://desk.local:8843/')]);
  fixture.packet([pointer('Last')], [text('Last', 'https://other.local')]);
  fixture.packet([pointer('Last', 0)]);
  fixture.packet([text('Unlisted', 'https://unlisted.local')]);
  fixture.packet(
    [pointer('Cleartext')],
    [text('Cleartext', 'http://cleartext.local')]
  );
  fixture.packet(
    [pointer('Outside')],
    [text('Outside', 'https://outside.example')]
  );
  for (let index = 0; index < 40; index++) {
    fixture.packet(
      [pointer(`Fixture-${index}`)],
      [text(`Fixture-${index}`, `https://test-${index}.local:8843`)]
    );
  }
  const { origins } = await search;
  assert.equal(origins.length, 30);
  assert.equal(origins[0], 'https://desk.local:8843');
  assert.equal(origins.at(-1), 'https://test-28.local:8843');
  assert.deepEqual(fixture.events, [
    [service, 'PTR'],
    [[{ name: `first.${service}`, type: 'TXT' }], 'results'],
    [[{ name: `cleartext.${service}`, type: 'TXT' }], 'results'],
    [[{ name: `outside.${service}`, type: 'TXT' }], 'results'],
    'destroy',
  ]);
});

test('desktop browse drains its socket after an empty search, error or cancellation', async () => {
  const empty = discoveryFixture();
  assert.deepEqual(await browseNearbyServers({ ...empty, durationMs: 1 }), {
    origins: [],
  });
  assert.deepEqual(empty.events.slice(-1), ['destroy']);

  const failed = discoveryFixture();
  const request = browseNearbyServers(failed);
  await Promise.resolve();
  failed.fail(new Error('synthetic socket refusal'));
  await assert.rejects(request, /synthetic socket refusal/);
  assert.deepEqual(failed.events.slice(-1), ['destroy']);

  const cancelled = discoveryFixture();
  const controller = new AbortController();
  const pending = browseNearbyServers({
    ...cancelled,
    signal: controller.signal,
  });
  await Promise.resolve();
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.deepEqual(cancelled.events.slice(-1), ['destroy']);
});

test('desktop browse IPC accepts only the owned frame and cancels work on window close', async () => {
  const origin = 'http://127.0.0.1:8787';
  const contents = {
    mainFrame: { url: `${origin}/#settings` },
    isDestroyed: () => false,
  };
  const handlers = new Map();
  let requests = 0;
  const ipcMain = {
    handle: (name, handler) => handlers.set(name, handler),
    removeHandler: (name) => handlers.delete(name),
  };
  const release = attachNearbyServers({
    ipcMain,
    contents,
    origin,
    browse: ({ signal }) =>
      new Promise((_resolve, reject) => {
        requests++;
        signal.addEventListener('abort', () => reject(signal.reason), {
          once: true,
        });
      }),
  });
  const browse = handlers.get(NEARBY_SERVERS_CHANNEL);
  const event = { sender: contents, senderFrame: contents.mainFrame };
  await assert.rejects(
    browse({ ...event, senderFrame: { url: origin } }),
    /unavailable/
  );
  assert.equal(requests, 0);
  const search = browse(event);
  await assert.rejects(browse(event), /unavailable/);
  assert.equal(requests, 1);
  release();
  release();
  await assert.rejects(search, { name: 'AbortError' });
  assert.equal(handlers.size, 0);
  await assert.rejects(browse(event), /unavailable/);
});

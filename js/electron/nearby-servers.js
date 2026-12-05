import { normalizeNearbyServerOrigin } from '../src/web/nearby-servers.js';
import { isOwnedMainFrame } from './owned-frame.js';

export const NEARBY_SERVERS_CHANNEL = 'meta-sovereign:nearby-servers';
const service = '_meta-sovereign._tcp.local';
const limit = 32;
const duration = 5000;

const loadMulticastDns = async () => (await import('multicast-dns')).default;
const dnsName = (value) => value.toLowerCase().replace(/\.$/, '');

const collectAnnouncements = (packet, entries) => {
  const records = [...packet.answers, ...packet.additionals];
  const found = [];
  for (const record of records) {
    if (record.type !== 'PTR' || dnsName(record.name) !== service) {
      continue;
    }
    const instance = dnsName(record.data);
    if (!instance.endsWith(`.${service}`)) {
      continue;
    }
    if (record.ttl === 0) {
      entries.delete(instance);
    } else if (entries.size < limit && !entries.has(instance)) {
      entries.set(instance, null);
      found.push(instance);
    }
  }
  for (const record of records) {
    if (record.type !== 'TXT') {
      continue;
    }
    const instance = dnsName(record.name);
    if (!entries.has(instance)) {
      continue;
    }
    const value =
      record.ttl > 0
        ? record.data
            .map((part) => part.toString('utf8'))
            .find((part) => /^origin=/i.test(part))
        : null;
    entries.set(instance, normalizeNearbyServerOrigin(value?.slice(7)));
  }
  return found.filter(
    (instance) => entries.has(instance) && !entries.get(instance)
  );
};

export const browseNearbyServers = async ({
  signal,
  loadDns = loadMulticastDns,
  durationMs = duration,
} = {}) => {
  const createDns = await loadDns();
  signal?.throwIfAborted();
  const client = createDns();
  return new Promise((resolve, reject) => {
    const entries = new Map();
    let ended = false;
    const finish = (error) => {
      if (ended) {
        return;
      }
      ended = true;
      globalThis.clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      client.removeListener('response', onResponse);
      client.destroy(() => {
        if (error) {
          reject(error);
        } else {
          resolve({ origins: [...new Set(entries.values())].filter(Boolean) });
        }
      });
    };
    const abort = () => finish(signal.reason);
    const onResponse = (packet) => {
      const missing = collectAnnouncements(packet, entries);
      if (missing.length) {
        client.query(
          missing.map((name) => ({ name, type: 'TXT' })),
          finishOnError
        );
      }
    };
    const finishOnError = (error) => {
      if (error) {
        finish(error);
      }
    };
    const timer = globalThis.setTimeout(finish, durationMs);
    signal?.addEventListener('abort', abort, { once: true });
    client.on('response', onResponse);
    client.on('error', finishOnError);
    try {
      client.query(service, 'PTR', finishOnError);
    } catch (error) {
      finish(error);
    }
  });
};

export const attachNearbyServers = ({
  ipcMain,
  contents,
  origin,
  browse = browseNearbyServers,
}) => {
  if (!ipcMain?.handle || !contents) {
    return () => {};
  }
  let closed = false;
  let active;
  ipcMain.handle(NEARBY_SERVERS_CHANNEL, async (event) => {
    if (closed || active || !isOwnedMainFrame(event, contents, origin)) {
      throw new Error('Nearby server search is unavailable');
    }
    const controller = new AbortController();
    active = controller;
    try {
      return await browse({ signal: controller.signal });
    } finally {
      active = undefined;
    }
  });
  return () => {
    if (closed) {
      return;
    }
    closed = true;
    active?.abort();
    ipcMain.removeHandler(NEARBY_SERVERS_CHANNEL);
  };
};

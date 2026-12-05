import assert from 'node:assert/strict';
import { createSocket } from 'node:dgram';
import { once } from 'node:events';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { browseNearbyServers } from '../../js/electron/nearby-servers.js';

const load = async (name) =>
  (
    await import(
      pathToFileURL(path.resolve(process.argv[2], 'node_modules', name))
    )
  ).default;

const multicastDns = await load('multicast-dns/index.js');
const dns = await load('dns-packet/index.js');
const address = '127.0.0.1';
const owner = createSocket('udp4');
const client = createSocket('udp4');
owner.bind(0, address);
client.bind(0, address);
await Promise.all([once(owner, 'listening'), once(client, 'listening')]);
const service = '_meta-sovereign._tcp.local';
const fqdn = `Synthetic fixture.${service}`;
const port = client.address().port;
const reply = dns.encode({
  type: 'response',
  answers: [
    { name: service, type: 'PTR', ttl: 30, data: fqdn },
    {
      name: fqdn,
      type: 'SRV',
      ttl: 30,
      data: { port: 8843, target: 'fixture.local' },
    },
    {
      name: fqdn,
      type: 'TXT',
      ttl: 30,
      data: ['origin=https://fixture.local:8843'],
    },
  ],
});

let drained = false;
const loadDns = async () => () => {
  const socket = multicastDns({
    socket: client,
    bind: false,
    port,
    ip: address,
    multicast: false,
  });
  client.once('close', () => {
    drained = true;
  });
  return socket;
};

const controller = new AbortController();
const receive = once(client, 'message', {
  signal: globalThis.AbortSignal.any([
    controller.signal,
    globalThis.AbortSignal.timeout(2000),
  ]),
});
const pending = browseNearbyServers({
  loadDns,
  signal: controller.signal,
  durationMs: 1200,
});
try {
  const [query, sender] = await receive;
  assert.equal(sender.address, address);
  assert.deepEqual(
    dns.decode(query).questions.map(({ name, type }) => [name, type]),
    [[service, 'PTR']]
  );
  owner.send(reply, port, address);
  assert.deepEqual(await pending, { origins: ['https://fixture.local:8843'] });
  assert.equal(drained, true);
  console.log(
    'The locked mDNS library browsed one service on loopback and closed its socket.'
  );
} finally {
  controller.abort();
  await pending.catch(() => {});
  owner.close();
}

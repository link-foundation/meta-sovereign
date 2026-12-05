import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearbyServerBrowser } from '../src/web/nearby-servers.js';

const bridge = (browse) => ({
  Plugins: { MetaSovereignNearbyServers: { browse } },
});

test('requires a bridge and starts browsing only when asked', async () => {
  assert.equal(nearbyServerBrowser({ Plugins: {} }), null);
  let calls = 0;
  const search = nearbyServerBrowser(
    bridge(async () => {
      calls += 1;
      return { origins: [] };
    })
  );
  assert.equal(calls, 0);
  assert.deepEqual(await search(), []);
  assert.equal(calls, 1);
});

test('returns only distinct HTTPS local origins from untrusted announcements', async () => {
  const search = nearbyServerBrowser(
    bridge(async () => ({
      origins: [
        'HTTPS://Office.local:443/',
        'https://office.local',
        'https://desk.local:8843',
        'http://cleartext.local:8843',
        'https://public.example',
        'https://desk.local/public',
        'https://secret@desk.local',
        'https://desk.local?query',
        'https://desk.local.attacker.example',
        'https://-desk.local',
        'https://192.0.2.12',
        null,
        ...Array(32).fill('invalid'),
        'https://past-limit.local',
      ],
    }))
  );
  assert.deepEqual(await search(), [
    'https://desk.local:8843',
    'https://office.local',
  ]);
});

test('reports permission, bridge and malformed result failures', async () => {
  const denied = new Error('permission denied');
  await assert.rejects(
    nearbyServerBrowser(bridge(() => Promise.reject(denied)))(),
    denied
  );
  await assert.rejects(
    nearbyServerBrowser(bridge(async () => ({ origins: 'invalid' })))(),
    /invalid response/
  );
});

test('uses the Electron shell search without invoking the mobile bridge', async () => {
  const search = nearbyServerBrowser(
    bridge(() => assert.fail('Unexpected use of the mobile bridge')),
    {
      platform: 'electron',
      browseNearbyServers: async () => ({
        origins: ['https://desk.local:8843'],
      }),
    }
  );
  assert.deepEqual(await search(), ['https://desk.local:8843']);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_PORTS,
  DISCOVERY_PATH,
} from '../src/web/discovery-constants.js';
import { isolateLinkedinFixtureDiscovery } from './helpers/e2e-cv-linkedin-experience.mjs';

test('LinkedIn recovery fixtures keep default discovery probes off the host', async () => {
  const base = 'http://127.0.0.1:49152';
  const routes = [];
  await isolateLinkedinFixtureDiscovery(
    { route: (...args) => routes.push(args) },
    base
  );
  assert.equal(routes.length, 1);
  const [[matches, reply]] = routes;
  for (const port of DEFAULT_PORTS) {
    assert.equal(
      matches(new URL(`http://127.0.0.1:${port}${DISCOVERY_PATH}`)),
      true
    );
  }
  for (const url of [
    `${base}${DISCOVERY_PATH}`,
    `http://127.0.0.1:8787/api/status`,
    `http://127.0.0.1:49153${DISCOVERY_PATH}`,
    `http://example.test:8787${DISCOVERY_PATH}`,
  ]) {
    assert.equal(matches(new URL(url)), false);
  }

  const response = await reply({ fulfill: (options) => options });
  assert.deepEqual(response, {
    headers: { 'access-control-allow-origin': base },
    json: {},
  });
});

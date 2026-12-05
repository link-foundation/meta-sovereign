import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import {
  DEFAULT_PORTS,
  DISCOVERY_PATH,
} from '../src/web/discovery-constants.js';
import { isolateLinkedinFixtureDiscovery } from './helpers/e2e-cv-linkedin-experience.mjs';

const { AbortSignal, Request, Response } = globalThis;

test('LinkedIn recovery fixtures keep default discovery probes off the host', async () => {
  const base = 'http://127.0.0.1:49152';
  const scripts = [];
  await isolateLinkedinFixtureDiscovery(
    { addInitScript: (...args) => scripts.push(args) },
    base
  );
  assert.equal(scripts.length, 1);
  const [[initialize, config]] = scripts;
  const calls = [];
  const nativeFetch = async (input, options) => {
    calls.push([input, options]);
    return Response.json({ native: true });
  };
  const realm = {
    config,
    URL,
    Request,
    Response,
    location: { origin: base },
    fetch: nativeFetch,
  };
  runInNewContext(`(${initialize})(config)`, realm);
  for (const port of DEFAULT_PORTS) {
    const request = new Request(`http://127.0.0.1:${port}${DISCOVERY_PATH}`);
    const response = await realm.fetch(request);
    assert.deepEqual(await response.json(), {});
  }
  const signal = AbortSignal.abort();
  await assert.rejects(
    realm.fetch(`http://127.0.0.1:8787${DISCOVERY_PATH}`, { signal }),
    { name: 'AbortError' }
  );
  assert.deepEqual(calls, []);
  const options = { cache: 'no-store' };
  for (const url of [
    `${base}${DISCOVERY_PATH}`,
    `http://127.0.0.1:8787/api/status`,
    `http://127.0.0.1:49153${DISCOVERY_PATH}`,
    `http://example.test:8787${DISCOVERY_PATH}`,
  ]) {
    const response = await realm.fetch(url, options);
    assert.deepEqual(await response.json(), { native: true });
    assert.deepEqual(calls.pop(), [url, options]);
  }
  const foreignRealm = {
    ...realm,
    location: { origin: 'https://example.test' },
    fetch: nativeFetch,
  };
  runInNewContext(`(${initialize})(config)`, foreignRealm);
  assert.equal(foreignRealm.fetch, nativeFetch);
});

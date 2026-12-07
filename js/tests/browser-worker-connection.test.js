import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request as httpsRequest } from 'node:https';
import { test } from 'node:test';
import { serveBrowserWorker } from '../src/cli/serve-browser-worker.js';
import { createBrowserWorkerEndpoint } from '../src/server/browser-worker-endpoint.js';
import { makeLocalCertificate } from '../src/server/local-tls.js';
import { BROWSER_ANSWER_PATH } from '../src/transport/browser-worker-routes.js';
import {
  decodeWire,
  encodeWire,
  LINO_BINARY,
  LINO_TEXT,
} from '../src/transport/lino.js';
import {
  BROWSER_WORKER_KEY,
  connectBrowserWorker,
  createBrowserWorkerConnection,
  disconnectBrowserWorker,
} from '../src/web/browser-worker-connection.js';

const key = 'b'.repeat(64);
const origin = 'capacitor://localhost';
const target = 'https://127.0.0.1:8787';
const caps = { available: false, sources: [] };
const lino = (payload, type = LINO_TEXT, status = 200) =>
  new globalThis.Response(encodeWire(payload, type), {
    status,
    headers: { 'content-type': type },
  });

const startWorker = async (t, request) => {
  const tls = makeLocalCertificate({ authority: true });
  const server = createBrowserWorkerEndpoint({
    origin,
    token: key,
    target,
    tls,
    request,
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `https://127.0.0.1:${server.address().port}`;
  return (
    path = BROWSER_ANSWER_PATH,
    { method = 'GET', headers = {}, body } = {}
  ) =>
    new Promise((resolve, reject) => {
      const req = httpsRequest(
        base + path,
        { method, headers: { accept: LINO_TEXT, ...headers }, ca: tls.cert },
        (res) => {
          const chunks = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('error', reject);
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              headers: res.headers,
              payload: chunks.length
                ? decodeWire(Buffer.concat(chunks), res.headers['content-type'])
                : null,
            })
          );
        }
      );
      req.on('error', reject);
      req.end(body);
    });
};

test('HTTPS worker enforces its origin, key and exact browser route surface', async (t) => {
  const forwarded = [];
  const query = await startWorker(t, (url, init) => {
    forwarded.push([url.pathname, init.method, init.headers]);
    return lino(caps);
  });
  const auth = { authorization: `Bearer ${key}`, origin };
  assert.equal((await query()).status, 401);
  assert.equal(
    (
      await query(BROWSER_ANSWER_PATH, {
        headers: { ...auth, authorization: `Bearer ${'a'.repeat(64)}` },
      })
    ).status,
    401
  );
  const denied = await query(BROWSER_ANSWER_PATH, {
    headers: { ...auth, origin: 'https://unrelated.example' },
  });
  assert.equal(denied.status, 403);
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
  for (const path of [
    '/api/links',
    `${BROWSER_ANSWER_PATH}?other=1`,
    `${BROWSER_ANSWER_PATH}/constructor`,
  ]) {
    const method = path.endsWith('constructor') ? 'POST' : 'GET';
    assert.equal((await query(path, { method, headers: auth })).status, 404);
  }
  const action = `${BROWSER_ANSWER_PATH}/inspect`;
  const preflight = await query(action, {
    method: 'OPTIONS',
    headers: {
      origin,
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'authorization,content-type',
      'access-control-request-private-network': 'true',
    },
  });
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['access-control-allow-origin'], origin);
  assert.equal(
    preflight.headers['access-control-allow-private-network'],
    'true'
  );
  assert.equal(
    preflight.headers['access-control-allow-credentials'],
    undefined
  );
  assert.equal(forwarded.length, 0);
  const allowed = await query(BROWSER_ANSWER_PATH, {
    headers: { ...auth, cookie: 'secret=browser-only' },
  });
  assert.deepEqual(allowed.payload, caps);
  assert.equal(allowed.headers['cache-control'], 'no-store');
  assert.equal(allowed.headers['access-control-allow-origin'], origin);
  assert.deepEqual(forwarded, [
    [BROWSER_ANSWER_PATH, 'GET', { accept: LINO_TEXT }],
  ]);
});

test('both Lino encodings forward once and a lost action receipt stays unconfirmed', async (t) => {
  const forwarded = [];
  const query = await startWorker(t, (url, init) => {
    assert.equal(url.origin, target);
    assert.equal(init.redirect, 'error');
    forwarded.push(decodeWire(init.body, init.headers['content-type']));
    assert.deepEqual(Object.keys(init.headers).sort(), [
      'accept',
      'content-type',
    ]);
    if (forwarded.length === 3) {
      throw new Error('test connection dropped after dispatch');
    }
    return lino({ accepted: true }, init.headers.accept);
  });
  const send = async (type, input) =>
    query(`${BROWSER_ANSWER_PATH}/select`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key}`,
        origin,
        accept: type,
        'content-type': type,
      },
      body: encodeWire(input, type),
    });
  assert.deepEqual((await send(LINO_TEXT, { option: 'one' })).payload, {
    accepted: true,
  });
  const binary = await send(LINO_BINARY, { option: 'two' });
  assert.match(binary.headers['content-type'], /^application\/lino-binary/);
  assert.deepEqual(binary.payload, { accepted: true });
  const lost = await send(LINO_BINARY, { option: 'three' });
  assert.equal(lost.status, 502);
  assert.equal(lost.payload.code, 'worker-response-unconfirmed');
  assert.deepEqual(forwarded, [
    { option: 'one' },
    { option: 'two' },
    { option: 'three' },
  ]);
});

test('browser operations stay isolated from the primary and signal worker loss once', async () => {
  const calls = [];
  const worker = createBrowserWorkerConnection(
    { origin: 'https://worker.example:8790', key },
    async (url, init) => {
      calls.push([url, init]);
      if (init.method === 'POST') {
        return lino(
          { code: 'worker-response-unconfirmed', error: 'Unavailable' },
          LINO_TEXT,
          502
        );
      }
      return lino(caps);
    }
  );
  let disconnects = 0;
  const unsubscribe = worker.subscribe(() => disconnects++);
  assert.deepEqual(await worker.api.browserAnswerCapabilities(), caps);
  await assert.rejects(worker.api.selectBrowserAnswer({ option: 'example' }), {
    code: 'worker-response-unconfirmed',
  });
  assert.equal(disconnects, 1);
  unsubscribe();
  assert.equal(calls.length, 2);
  assert.equal(calls[1][0].pathname, `${BROWSER_ANSWER_PATH}/select`);
  for (const [url, init] of calls) {
    assert.equal(url.origin, worker.origin);
    assert.equal(init.credentials, 'omit');
    assert.equal(init.redirect, 'error');
    assert.equal(init.referrerPolicy, 'no-referrer');
    assert.equal(init.headers.get('authorization'), `Bearer ${key}`);
    assert.equal(init.headers.has('cookie'), false);
  }
});

test('only a verified HTTPS worker address is stored in this tab', async (t) => {
  const storage = new Map();
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      setItem: (name, value) => storage.set(name, value),
      removeItem: (name) => storage.delete(name),
    },
  });
  t.after(() => {
    if (prior) {
      Object.defineProperty(globalThis, 'sessionStorage', prior);
    } else {
      delete globalThis.sessionStorage;
    }
  });
  const input = { origin: 'https://worker.example:8790', key };
  const fetch = t.mock.method(globalThis, 'fetch', () =>
    lino({ code: 'worker-key-required' }, LINO_TEXT, 401)
  );
  await assert.rejects(
    connectBrowserWorker({ ...input, origin: 'http://worker.example' }),
    { code: 'invalid' }
  );
  assert.equal(fetch.mock.callCount(), 0);
  await assert.rejects(connectBrowserWorker(input), { code: 'keyRejected' });
  assert.equal(storage.size, 0);
  fetch.mock.mockImplementation(() => lino(caps));
  await connectBrowserWorker(input);
  assert.deepEqual(JSON.parse(storage.get(BROWSER_WORKER_KEY)), input);
  disconnectBrowserWorker();
  assert.equal(storage.size, 0);
});

test('CLI refuses a non-loopback upstream before reading any files', async () => {
  const logs = [];
  const result = await serveBrowserWorker(
    { 'allow-origin': origin, target: 'https://elsewhere.example' },
    (line) => logs.push(line)
  );
  assert.equal(result, 1);
  assert.match(logs[0], /loopback origin/);
});

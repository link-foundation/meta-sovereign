import assert from 'node:assert/strict';
import { once } from 'node:events';
import { connect } from 'node:net';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { runCli } from '../src/cli/index.js';
import { openDualStore } from '../src/storage/index.js';
import { createMemoryStore } from '../src/storage/universal.js';
import {
  decodeWire,
  LINO_BINARY,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import { temporaryDirectory } from './helpers/temporary-directory.mjs';
import { whatsappContactTargets } from '../../experiments/issue-56/question-whatsapp-links-fixture.mjs';
import {
  callback,
  config,
  eventFixture,
  signature,
  signedWhatsappServer,
} from '../../experiments/issue-56/whatsapp-signed-fixture.mjs';
import { createPasscodeLock } from '../src/server/passcode.js';

const questionId = 'msg:whatsapp:wamid.question';
const contactId = 'msg:whatsapp:wamid.contact';
const serverFor = async (t, options) => {
  const server = await signedWhatsappServer(options);
  t.after(() => server.close());
  return server;
};

test('only an explicitly configured WhatsApp callback echoes the exact challenge', async (t) => {
  const query = new URLSearchParams({
    'hub.mode': 'subscribe',
    'hub.verify_token': config.MS_WHATSAPP_WEBHOOK_VERIFY_TOKEN,
    'hub.challenge': '00000123456789',
  });
  const available = await serverFor(t, { store: createMemoryStore() });
  const challenge = await fetch(`${available.base}${callback}?${query}`);
  const challengeText = await challenge.text();
  assert.equal(challenge.status, 200);
  assert.equal(challenge.headers.get('cache-control'), 'no-store');
  assert.equal(challengeText, '00000123456789');

  const ambiguous = await fetch(
    `${available.base}${callback}?${query}&hub.challenge=2`
  );
  assert.equal(ambiguous.status, 403);
  await ambiguous.text();
  query.set('hub.verify_token', 'incorrect_test_token');
  assert.equal(
    (await fetch(`${available.base}${callback}?${query}`)).status,
    403
  );

  for (const type of [LINO_TEXT, LINO_BINARY]) {
    const expected = { ok: true, state: 'configured', callbackPath: callback };
    const response = await fetch(`${available.base}/api/whatsapp/cloud`, {
      headers: { accept: type },
    });
    assert.deepEqual(await readWireResponse(response), expected);
    const lines = [];
    assert.equal(
      await runCli(
        [
          'whatsapp-cloud-status',
          `--url=${available.base}`,
          ...(type === LINO_BINARY ? ['--binary'] : []),
        ],
        { log: (line) => lines.push(line) }
      ),
      0
    );
    assert.deepEqual(
      lines.map((line) => decodeWire(line, LINO_TEXT)),
      [expected]
    );
  }
  const unavailable = await serverFor(t, {
    store: createMemoryStore(),
    enabled: false,
  });
  assert.equal(
    (await fetch(`${unavailable.base}${callback}?${query}`)).status,
    404
  );
  assert.deepEqual(
    await readWireResponse(
      await fetch(`${unavailable.base}/api/whatsapp/cloud`)
    ),
    { ok: true, state: 'disabled' }
  );
});

test('the signed WhatsApp callback saves exact raw UTF-8 once and flushes before success', async (t) => {
  const storeDir = await temporaryDirectory(t, 'ms-whatsapp-webhook-');
  const server = await serverFor(t, { storeDir });
  const event = eventFixture();
  const bodyText = '¿Cuál es tu experiencia?\nОпыт разработки';
  event.entry[0].changes[0].value.messages[1].text.body = bodyText;
  // The provider generates a signature over the exact whitespace and bytes.
  const body = `${JSON.stringify(event, null, 2)}\n`;
  const answer = await server.post(body, { accept: 'text/plain' });
  const acknowledgment = await answer.text();
  assert.equal(answer.status, 200);
  assert.equal(acknowledgment, 'OK');
  const open = await openDualStore(storeDir, { readOnly: true });
  let question;
  try {
    question = await open.get(questionId);
    assert.equal(question.body, bodyText);
    assert.equal(question.outgoing, false);
    assert.deepEqual((await open.get(contactId)).links, whatsappContactTargets);
  } finally {
    await open.close();
  }
  const changed = eventFixture();
  changed.entry[0].changes[0].value.messages[1].text.body =
    'Conflicting replay';
  const replay = await server.post(JSON.stringify(changed));
  assert.equal(replay.status, 200);
  await replay.text();
  await server.close();
  const reopened = await openDualStore(storeDir, { readOnly: true });
  try {
    assert.deepEqual(await reopened.get(questionId), question);
    assert.equal(
      (await reopened.query((link) => link.source === 'whatsapp')).length,
      2
    );
  } finally {
    await reopened.close();
  }
});

test('the callback refuses tampered, invalid, oversized, foreign and locked events before persisting a chat', async (t) => {
  const storeDir = await temporaryDirectory(t, 'ms-whatsapp-webhook-refusal-');
  const store = createMemoryStore();
  const server = await serverFor(t, { store, storeDir });
  const event = eventFixture();
  const body = JSON.stringify(event);
  const noSignature = await fetch(server.base + callback, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  });
  assert.equal(noSignature.status, 403);
  await noSignature.text();
  const foreign = eventFixture().entry[0];
  foreign.changes[0].value.metadata.phone_number_id = '99999999';
  const wrongAccount = eventFixture();
  wrongAccount.entry[0].id = '99999998';
  for (const [input, headers, status] of [
    [`${body}\n`, { 'x-hub-signature-256': signature(body) }, 403],
    [body, { origin: 'https://unrelated.example.test' }, 403],
    [body, { 'content-type': 'text/plain' }, 415],
    ['{"event":', {}, 400],
    [JSON.stringify(wrongAccount), {}, 403],
    [JSON.stringify({ ...event, entry: [...event.entry, foreign] }), {}, 403],
    [Buffer.alloc(3_000_001), {}, 413],
  ]) {
    const response = await server.post(input, headers);
    assert.equal(response.status, status);
    await response.text();
  }
  const otherRoute = await server.post(body, {}, '/api/whatsapp/archive');
  assert.equal(otherRoute.status, 415);
  await otherRoute.text();

  const locked = createPasscodeLock({ dir: storeDir });
  assert.equal(
    (await locked.set({ passcode: 'valid fixture passcode' })).ok,
    true
  );
  const response = await server.post(body);
  assert.equal(response.status, 423);
  await response.text();
  assert.deepEqual(await store.query((link) => link.source === 'whatsapp'), []);
});

test('the callback refuses a second event during an incomplete first body and can recover after disconnect', async (t) => {
  const store = createMemoryStore();
  const server = await serverFor(t, { store });
  const body = JSON.stringify(eventFixture());
  const { hostname, host, port } = new URL(server.base);
  const connection = connect(Number(port), hostname);
  t.after(() => connection.destroy());
  await once(connection, 'connect');
  const closed = once(connection, 'close');
  connection.write(
    [
      `POST ${callback} HTTP/1.1`,
      `Host: ${host}`,
      'Content-Type: application/json',
      `Content-Length: ${Buffer.byteLength(body)}`,
      `X-Hub-Signature-256: ${signature(body)}`,
      '',
      body.slice(0, 10),
    ].join('\r\n')
  );
  // Keep the first connection open without racing connection establishment.
  for (let attempt = 0; attempt < 20; attempt++) {
    const probe = await server.post('{}');
    await probe.text();
    if (probe.status === 429) {
      break;
    }
    assert.equal(probe.status, 400);
    assert.ok(attempt < 19, 'the first body did not reserve the callback');
    await delay(25);
  }
  connection.destroy();
  await closed;
  for (let attempt = 0; attempt < 20; attempt++) {
    const probe = await server.post(body);
    await probe.text();
    if (probe.status === 200) {
      break;
    }
    assert.equal(probe.status, 429);
    assert.ok(attempt < 19, 'the callback did not release its abandoned body');
    await delay(25);
  }
  assert.equal(
    (await store.query((link) => link.source === 'whatsapp')).length,
    2
  );
});

test('signed status events and replays preserve known and deleted messages', async (t) => {
  const store = createMemoryStore();
  const server = await serverFor(t, {
    store,
    enableSync: Boolean(process.versions.bun),
  });
  const event = eventFixture();
  const questionPath = `${server.base}/links/${encodeURIComponent(questionId)}`;
  const post = async (event, expectedCount) => {
    const response = await server.post(JSON.stringify(event));
    assert.equal(response.status, 200);
    await response.text();
    const status = await readWireResponse(
      await fetch(`${server.base}/api/whatsapp/cloud`)
    );
    assert.equal(status.latest.imported, expectedCount);
    assert.ok(Number.isFinite(Date.parse(status.latest.at)));
  };
  await post(event, 2);
  const known = await store.get(contactId);
  const statusEvent = eventFixture();
  const { value } = statusEvent.entry[0].changes[0];
  delete value.messages;
  value.statuses = [{ id: 'wamid.contact', status: 'failed' }];
  await post(statusEvent, 0);
  assert.deepEqual(await store.get(contactId), known);

  const deleted = await fetch(`${questionPath}?purge=1&confirm=1`, {
    method: 'DELETE',
    headers: { accept: LINO_TEXT },
  });
  assert.equal(deleted.status, 200);
  await deleted.text();
  await post(event, 0);
  const missing = await fetch(questionPath);
  assert.equal(missing.status, 404);
  await missing.text();
});

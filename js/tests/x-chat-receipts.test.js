import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeAutomation } from '../src/automation/automations.js';
import { recordOutcome } from '../src/automation/record-outcome.js';
import { saveSettings } from '../src/automation/safety.js';
import { cliServerClient } from '../src/cli/server-lino-client.js';
import { createDefaultSender } from '../src/sources/browser-sender.js';
import { pullLiveInto } from '../src/sources/index.js';
import { createXLive } from '../src/sources/x.js';
import { withCausalWrites } from '../src/storage/causal-writes.js';
import { withMessageVersions } from '../src/storage/message-versions.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { startQuestionFixtureServer } from './helpers/question-fixture-server.mjs';

const draft = {
  source: 'x',
  chat: '11-22',
  text: 'Confirmed reply.',
  clientId: 'x-fixture',
};
const receipt = {
  data: { dm_conversation_id: draft.chat, dm_event_id: '412' },
};
const fixture = (response, beforeIssue) => {
  const requests = [];
  let browserSends = 0;
  const live = createXLive({
    accessToken: 'fixture-token',
    baseUrl: 'https://x.example',
    fetchImpl: async (url, init) => {
      requests.push({
        path: new URL(url).pathname,
        body: JSON.parse(init.body),
      });
      return globalThis.Response.json(response);
    },
  });
  const store = createMemoryStore();
  const send = createDefaultSender({
    store,
    getSource: () => ({ live }),
    options: { x: { beforeIssue: () => beforeIssue?.(store) } },
    browser: {
      async send() {
        browserSends++;
        return { status: 'sent' };
      },
    },
  });
  return { requests, live, store, send, browserSends: () => browserSends };
};

test('X uses the provider message ID in Chat and automated history', async () => {
  const owned = fixture(receipt);
  const server = await startQuestionFixtureServer({
    store: owned.store,
    send: owned.send,
  });
  try {
    for (const binary of [false, true]) {
      const http = cliServerClient(`http://127.0.0.1:${server.port}`, binary);
      const preview = await http('/api/send', draft);
      assert.equal(preview.status, 428);
      const sent = await http('/api/send', {
        ...draft,
        confirmToken: preview.answer.confirm.token,
      });
      assert.equal(sent.status, 200);
      assert.equal(sent.answer.link.id, 'msg:x:412');
      assert.equal(sent.answer.link.delivery, 'sent');
      assert.equal(sent.answer.link.outgoing, true);
    }
    assert.deepEqual(owned.requests, [
      {
        path: '/2/dm_conversations/11-22/messages',
        body: { text: draft.text },
      },
    ]);
    const result = await owned.send(draft);
    const automation = normalizeAutomation({
      id: 'automation:x-receipt',
      name: 'X receipt',
    });
    await recordOutcome({
      store: owned.store,
      automation,
      draft,
      outcome: { status: 'sent', result },
      nowIso: () => '2026-03-20T12:00:00Z',
      log: () => {},
    });
    const [message] = await owned.store.query(
      (row) => row.source === 'x' && row.id.startsWith('msg:')
    );
    assert.equal(message.id, 'msg:x:412');
    assert.equal(message.delivery, 'sent');
    assert.equal(message.outgoing, true);
    assert.equal(message.automation, automation.id);
    assert.equal(owned.browserSends(), 0);
  } finally {
    await server.close();
  }
});

test('X refresh retains the verified send and imports other message direction as unknown', async () => {
  const owned = fixture(receipt);
  const store = withMessageVersions(withCausalWrites(owned.store));
  const result = await owned.send(draft);
  const automation = normalizeAutomation({ id: 'automation:x-refresh' });
  await recordOutcome({
    store,
    automation,
    draft,
    outcome: { status: 'sent', result },
    nowIso: () => '2026-03-20T12:00:00Z',
    log: () => {},
  });
  const events = [
    { id: '412', sender_id: '11', text: draft.text },
    { id: '413', sender_id: '22', text: 'Reply from the other person.' },
  ].map((event) => ({
    ...event,
    event_type: 'MessageCreate',
    dm_conversation_id: draft.chat,
    created_at: '2026-03-20T12:00:12Z',
  }));
  const live = createXLive({
    accessToken: 'fixture-token',
    baseUrl: 'https://x.example',
    fetchImpl: async () => globalThis.Response.json({ data: events }),
  });
  const pull = await pullLiveInto(store, 'x', { live });
  assert.equal(pull.imported, 2);
  const sent = await store.get(result.link.id);
  assert.equal(sent.outgoing, true);
  assert.equal(sent.delivery, 'sent');
  assert.equal(sent.automation, automation.id);
  assert.equal(sent.sender, '11');
  assert.equal(sent.timestamp, events[0].created_at);
  assert.deepEqual(sent.raw, events[0]);
  const received = await store.get('msg:x:413');
  assert.equal(received.outgoing, undefined);
  assert.equal(received.delivery, undefined);
  assert.equal(received.sender, '22');

  events[0].dm_conversation_id = '33-55';
  await pullLiveInto(store, 'x', { live });
  const moved = await store.get(result.link.id);
  assert.equal(moved.chat, '33-55');
  assert.equal(moved.outgoing, undefined);
  assert.equal(moved.delivery, undefined);
});

test('missing or contradictory X DM receipts are uncertain and never fall back', async () => {
  for (const response of [
    {},
    { data: { dm_conversation_id: draft.chat } },
    { data: { dm_conversation_id: '33-44', dm_event_id: '412' } },
    { data: { dm_conversation_id: draft.chat, dm_event_id: 'invalid' } },
  ]) {
    const owned = fixture(response);
    await assert.rejects(owned.send(draft), {
      code: 'send-unknown',
      ambiguous: true,
      fallback: false,
    });
    assert.equal(owned.requests.length, 1);
    assert.equal(owned.browserSends(), 0);
  }
});

test('X rechecks the owner at the final request boundary', async () => {
  const owned = fixture(receipt, (store) =>
    saveSettings(store, { optOut: [{ source: 'x', chat: draft.chat }] })
  );
  await assert.rejects(owned.send(draft), { code: 'opted-out' });
  assert.deepEqual(owned.requests, []);
  assert.equal(owned.browserSends(), 0);
});

test('X only accepts a new direct conversation containing the requested user', async () => {
  const owned = fixture(receipt);
  const sent = await owned.live.sendMessage({ to: '22', text: draft.text });
  assert.equal(sent.link.id, 'msg:x:412');
  await assert.rejects(owned.live.sendMessage({ to: '33', text: draft.text }), {
    code: 'send-unknown',
  });
  await assert.rejects(
    owned.live.sendMessage({ to: '11-22', text: draft.text }),
    { code: 'unsupported-chat' }
  );
  assert.equal(owned.requests.length, 2);
});

test('retrying a shared X send with an unknown receipt never writes again', async () => {
  const owned = fixture({});
  const server = await startQuestionFixtureServer({
    store: owned.store,
    send: owned.send,
  });
  try {
    for (const binary of [false, true]) {
      const http = cliServerClient(`http://127.0.0.1:${server.port}`, binary);
      const preview = await http('/api/send', draft);
      const sent = await http('/api/send', {
        ...draft,
        confirmToken: preview.answer.confirm.token,
      });
      assert.equal(sent.answer.code, 'send-unknown');
    }
    assert.equal(owned.requests.length, 1);
    assert.equal(owned.browserSends(), 0);
    assert.deepEqual(
      await owned.store.query((row) => row.id.startsWith('msg:x:')),
      []
    );
  } finally {
    await server.close();
  }
});

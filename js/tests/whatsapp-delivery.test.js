import assert from 'node:assert/strict';
import test from 'node:test';
import { recordOutcome } from '../src/automation/record-outcome.js';
import { normalizeAutomation } from '../src/automation/automations.js';
import { learnSavedAnswers } from '../src/automation/question-store.js';
import { runCli } from '../src/cli/index.js';
import { openDualStore } from '../src/storage/index.js';
import { createMemoryStore } from '../src/storage/universal.js';
import { decodeWire, LINO_TEXT } from '../src/transport/lino.js';
import {
  mockWhatsAppSender,
  outgoingId,
  outgoingReceipt,
  outgoingText,
} from '../../experiments/issue-56/whatsapp-delivery-fixture.mjs';
import {
  whatsappChat,
  whatsappQuestion,
} from '../../experiments/issue-56/question-whatsapp-links-fixture.mjs';
import {
  signedWhatsappServer,
  statusFixture,
} from '../../experiments/issue-56/whatsapp-signed-fixture.mjs';
import { temporaryDirectory } from './helpers/temporary-directory.mjs';

const id = `msg:whatsapp:${outgoingId}`;
const statusEvent = (state, overrides = {}) => ({
  id: outgoingId,
  status: state,
  timestamp: '1795305610',
  recipient_id: whatsappChat,
  ...overrides,
});

const postStatus = async (server, status) => {
  const response = await server.post(JSON.stringify(statusFixture(status)));
  await response.text();
  return response.status;
};

test('a Cloud API acceptance returns the native message ID and exact destination', async () => {
  const mock = mockWhatsAppSender();
  const result = await mock.send({
    source: 'whatsapp',
    chat: whatsappChat,
    text: outgoingText,
  });
  assert.equal(result.link?.id, id);
  assert.equal(result.link.delivery, 'accepted');
  assert.equal(result.link.chat, whatsappChat);
  assert.deepEqual(result.link.whatsappCloud.recipient, {
    number: whatsappChat,
  });
  assert.equal(mock.requests.length, 1);
});

test('signed Cloud delivery receipts update the exact persisted outgoing message without sending again', async (t) => {
  const storeDir = await temporaryDirectory(t, 'ms-whatsapp-delivery-');
  const mock = mockWhatsAppSender({
    beforeResponse: async ({ biz_opaque_callback_data: callback }) => {
      assert.equal(
        await postStatus(
          server,
          statusEvent('delivered', { biz_opaque_callback_data: callback })
        ),
        503
      );
    },
  });
  const server = await signedWhatsappServer({ storeDir, send: mock.send });
  t.after(() => server.close());
  const cli = async (binary) => {
    const lines = [];
    const exit = await runCli(
      [
        'chat',
        'send',
        '--source=whatsapp',
        `--chat=${whatsappChat}`,
        `--text=${outgoingText}`,
        '--confirm',
        '--client-id=cloud-receipt-fixture',
        `--url=${server.base}`,
        ...(binary ? ['--binary'] : []),
      ],
      { log: (line) => lines.push(line) }
    );
    assert.equal(exit, 0, lines.join('\n'));
    return decodeWire(lines[0], LINO_TEXT);
  };
  assert.deepEqual(await cli(false), {
    status: 'accepted',
    clientId: 'cloud-receipt-fixture',
    id,
    via: 'api',
    delivery: 'accepted',
  });
  const callback = mock.requests[0].body.biz_opaque_callback_data;
  const observe = async (state, extra) => {
    const opened = await openDualStore(storeDir, { readOnly: true });
    try {
      const message = await opened.get(id);
      assert.equal(message.delivery, state);
      assert.equal(message.outgoing, true);
      assert.equal(message.body, outgoingText);
      assert.equal(message.chat, whatsappChat);
      assert.equal(message.whatsappCloud.callback, callback);
      await extra?.(opened);
      return message;
    } finally {
      await opened.close();
    }
  };
  const accepted = await observe('accepted');
  for (const overrides of [
    { recipient_id: '15555550999' },
    { biz_opaque_callback_data: 'different-request' },
    { id: 'wamid.somebody-else' },
    { timestamp: 'not-a-timestamp' },
  ]) {
    assert.equal(
      await postStatus(server, statusEvent('delivered', overrides)),
      200
    );
  }
  assert.deepEqual(
    await observe('accepted', async (store) => {
      assert.equal(await store.get('msg:whatsapp:wamid.somebody-else'), null);
    }),
    accepted
  );
  assert.equal(
    await postStatus(
      server,
      statusEvent('delivered', { biz_opaque_callback_data: callback })
    ),
    200
  );
  await observe('delivered');
  assert.equal(await postStatus(server, statusEvent('read')), 200);
  const read = await observe('read');
  for (const state of ['sent', 'delivered', 'failed', 'read']) {
    assert.equal(await postStatus(server, statusEvent(state)), 200);
  }
  assert.deepEqual(await observe('read'), read);
  for (const binary of [false, true]) {
    const lines = [];
    const code = await runCli(
      [
        'chat',
        'delivery',
        `--id=${id}`,
        `--url=${server.base}`,
        ...(binary ? ['--binary'] : []),
      ],
      { log: (line) => lines.push(line) }
    );
    assert.equal(code, 0, lines.join('\n'));
    assert.deepEqual(decodeWire(lines[0], LINO_TEXT), {
      id,
      delivery: 'read',
      via: 'api',
    });
  }
  assert.deepEqual(await cli(true), {
    status: 'sent',
    clientId: 'cloud-receipt-fixture',
    id,
    via: 'api',
    delivery: 'read',
  });
  assert.equal(mock.requests.length, 1);
  assert.equal(mock.requests[0].body.to, whatsappChat);
  assert.equal(mock.browserSends(), 0);
  assert.match(callback, /^ms-wa:\d{13}:[a-f\d-]{36}$/);
});

test('ambiguous WhatsApp responses never fall back to a second send', async () => {
  for (const response of [
    { ...outgoingReceipt, messages: [] },
    {
      ...outgoingReceipt,
      contacts: [{ input: '15555550999', wa_id: '15555550999' }],
    },
    { ...outgoingReceipt, contacts: { input: whatsappChat } },
  ]) {
    const mock = mockWhatsAppSender({ response });
    await assert.rejects(
      mock.send({ source: 'whatsapp', chat: whatsappChat, text: outgoingText }),
      {
        code: 'send-unknown',
        ambiguous: true,
        fallback: false,
      }
    );
    assert.equal(mock.requests.length, 1);
    assert.equal(mock.browserSends(), 0);
  }
});

test('only observed sends can teach answers, and failed Cloud delivery stays visible', async (t) => {
  const store = createMemoryStore();
  const automation = normalizeAutomation({ id: 'automation:cloud-receipt' });
  const mock = mockWhatsAppSender({ store });
  const draft = { source: 'whatsapp', chat: whatsappChat, text: outgoingText };
  const result = await mock.send(draft);
  await store.put({
    id: 'msg:whatsapp:wamid.learn-question',
    ...draft,
    text: undefined,
    body: whatsappQuestion,
    timestamp: new Date(Date.parse(result.link.timestamp) - 1000).toISOString(),
    sender: whatsappChat,
    outgoing: false,
  });
  await recordOutcome({
    store,
    automation,
    draft,
    outcome: { status: 'sent', result },
    log: () => {},
    nowIso: () => result.link.timestamp,
  });
  assert.equal((await store.get(id)).delivery, 'accepted');
  assert.deepEqual((await learnSavedAnswers(store)).rules, []);
  const server = await signedWhatsappServer({ store });
  t.after(() => server.close());
  assert.equal(await postStatus(server, statusEvent('failed')), 200);
  const failed = await store.get(id);
  assert.equal(failed.delivery, 'failed');
  assert.equal(failed.automation, automation.id);
  assert.deepEqual((await learnSavedAnswers(store)).rules, []);
  assert.equal(await postStatus(server, statusEvent('sent')), 200);
  assert.deepEqual(await store.get(id), failed);
  assert.equal(await postStatus(server, statusEvent('delivered')), 200);
  const preview = await learnSavedAnswers(store);
  assert.deepEqual(preview.rules[0].answers[0].evidence, [id]);
  assert.equal(preview.rules[0].answers[0].count, 1);
});

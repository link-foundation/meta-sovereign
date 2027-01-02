import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appMessageIndex,
  readAppMessage,
  writeAppMessage,
} from '../src/web/app-message.js';
import { parseMessageParts } from '../src/web/message-parts.js';
import { restoreOutbox } from '../src/web/chat-outbox.js';
import { buildRfc822 } from '../src/sources/email-compose.js';
import { parseRfc822Message } from '../src/sources/email-records.js';

test('plain MIME mail round-trips a portable reply across provider ids', () => {
  const mail = (text, id) =>
    parseRfc822Message(
      buildRfc822({
        from: 'a@example.org',
        to: 'b@example.org',
        subject: 'Test',
        text,
        messageId: id,
        references: ['root@example.org'],
      })
    );
  const first = mail(writeAppMessage('Ready?'), 'a@example.org');
  const next = mail(writeAppMessage('Yes!\n来吧', first.body), 'b@example.org');
  const parts = parseMessageParts(next, {
    appMessages: appMessageIndex([first, next]),
    get: () => undefined,
  });
  assert.equal(parts.text.replaceAll('\r', ''), 'Yes!\n来吧');
  assert.equal(parts.replyRef.linkId, first.id);
  assert.equal(parts.replyRef.text, 'Ready?');
  assert.equal(parts.app.parent, readAppMessage(first.body).id);
});

test('unknown, malformed or quoted markers remain ordinary content', () => {
  const text = writeAppMessage('Hello');
  for (const body of [
    text.replace('/1 ', '/2 '),
    text.slice(0, -1),
    `${text}\nRegular text`,
    '[meta-sovereign/1 12345678901234567890]',
    'x\n[meta-sovereign/1 javascript:alert(1)]',
  ]) {
    assert.equal(readAppMessage(body), null);
    assert.equal(parseMessageParts({ body }).text, body);
  }
});

test('portable replies cannot target hidden, duplicate or other chats', () => {
  const first = { id: 'a', body: writeAppMessage('Hi'), chat: 'one' };
  const reply = {
    id: 'b',
    body: writeAppMessage('OK', first.body),
    chat: 'one',
  };
  for (const shown of [
    [first, { ...first, id: 'c' }],
    [{ ...first, hidden: true }],
    [{ ...first, deleted: true }],
    [{ ...first, chat: 'two' }],
    [],
  ]) {
    const byId = new Map();
    byId.appMessages = appMessageIndex(shown);
    assert.equal(parseMessageParts(reply, byId).replyRef, null);
  }
});

test('restoring an interrupted send keeps both independent ids', () => {
  const item = {
    clientId: 'local-only',
    text: writeAppMessage('Draft'),
    appMessage: true,
    status: 'sending',
    key: 'vk:7',
    chat: '7',
    source: 'vk',
    at: new Date().toISOString(),
  };
  const [restored] = restoreOutbox(JSON.parse(JSON.stringify([item])));
  assert.equal(restored.status, 'queued');
  assert.equal(restored.text, item.text);
  assert.equal(restored.clientId, item.clientId);
  assert.equal(restored.text.includes(item.clientId), false);
});

test('provider replies and their selected quotes retain precedence', () => {
  const other = {
    id: 'msg:telegram:42:1',
    chat: '42',
    source: 'telegram',
    body: writeAppMessage('Other'),
  };
  const byId = new Map();
  byId.appMessages = appMessageIndex([other]);
  const parts = parseMessageParts(
    {
      chat: '42',
      source: 'telegram',
      body: writeAppMessage('Answer', other.body),
      raw: { replyTo: { replyToMsgId: 2, quoteText: 'Selected' } },
    },
    byId
  );
  assert.equal(parts.replyRef.linkId, 'msg:telegram:42:2');
  assert.equal(parts.replyRef.quoteText, 'Selected');
});

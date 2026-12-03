import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createBrowserSender,
  createDefaultSender,
} from '../src/sources/browser-sender.js';
import { createXLive, xUpdatesToLinks } from '../src/sources/x.js';
import { createMemoryStore } from '../src/storage/universal.js';

const publicPost = {
  id: '98',
  conversation_id: '97',
  author_id: '12',
  text: 'Public reply.',
};
const chatDraft = { source: 'x', text: 'Private reply.' };
const refusal = { code: 'unsupported-chat', fallback: false };

test('X uses separate chat keys for public mentions and private groups', () => {
  const [post, dm] = xUpdatesToLinks([
    publicPost,
    {
      id: '99',
      dm_conversation_id: '97',
      sender_id: '21',
      event_type: 'MessageCreate',
      text: 'Private group message.',
    },
  ]);
  assert.equal(post.chat, 'post:97');
  assert.equal(dm.chat, '97');
  assert.equal(post.id, 'msg:x:98');
});

test('explicit public destinations cannot send through the X API or browser', async () => {
  let dispatches = 0;
  const live = createXLive({
    accessToken: 'fixture-token',
    fetchImpl: async () => {
      dispatches++;
      return globalThis.Response.json({
        data: { dm_conversation_id: '11-22', dm_event_id: '34' },
      });
    },
  });
  const browser = createBrowserSender({
    openSession: async () => {
      dispatches++;
      throw new Error('Public address reached browser');
    },
  });
  try {
    for (const chat of ['post:97', 'wall:self']) {
      const draft = { ...chatDraft, chat, to: '22' };
      await assert.rejects(() => live.sendMessage(draft), refusal);
      await assert.rejects(() => browser.send(draft), refusal);
    }
    assert.equal(dispatches, 0);
  } finally {
    await browser.close();
  }
});

test('historical numeric mention threads never reach the shared senders', async () => {
  const store = createMemoryStore();
  const [post] = xUpdatesToLinks([publicPost]);
  await store.put({ ...post, chat: '97' });
  const attempts = [];
  const send = createDefaultSender({
    store,
    getSource: () => ({
      live: {
        async sendMessage(draft) {
          attempts.push(draft);
          return {};
        },
      },
    }),
    browser: {
      async send(draft) {
        attempts.push(draft);
        return {};
      },
    },
  });
  await assert.rejects(async () => send({ ...chatDraft, chat: '97' }), refusal);
  assert.deepEqual(attempts, []);
  await send({ ...chatDraft, chat: '87' });
  await send({ ...chatDraft, chat: '11-22' });
  assert.deepEqual(
    attempts.map(({ chat }) => chat),
    ['87', '11-22']
  );
});

test('X uses the confirmed draft address ahead of connection defaults', async () => {
  const paths = [];
  const live = createXLive({
    accessToken: 'fixture-token',
    baseUrl: 'https://x.example',
    fetchImpl: async (url) => {
      const { pathname } = new URL(url);
      paths.push(pathname);
      return globalThis.Response.json({
        data: { dm_conversation_id: '11-22', dm_event_id: '34' },
      });
    },
  });
  const defaults = { conversationId: '44-55', participantId: '55' };
  await live.sendMessage({ text: chatDraft.text, chat: '11-22' }, defaults);
  await live.sendMessage({ text: chatDraft.text, to: '22' }, defaults);
  assert.deepEqual(paths, [
    '/2/dm_conversations/11-22/messages',
    '/2/dm_conversations/with/22/messages',
  ]);
});

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { cliServerClient } from '../src/cli/server-lino-client.js';
import { startServer } from '../src/server/index.js';
import { createLinoTextStore } from '../src/storage/lino-store.js';

const message = {
  source: 'hh',
  chat: '7',
  id: 'msg:hh:7:101',
  tokens: ['message', 'hh', '7'],
  sender: 'employer',
  body: 'Can you bring the documents?',
  via: 'browser',
};
const draft = {
  source: 'hh',
  chat: '7',
  text: 'I will bring my documents on Friday.',
  hhBrowserMessage: message.id,
  clientId: 'reviewed-hh-reply',
};

const withRestart = async (
  verify,
  { onIssue, configureStore, accountForStore } = {}
) => {
  const folder = await mkdtemp(join(tmpdir(), 'ms-hh-send-restart-'));
  const file = join(folder, 'messages.lino');
  const attempts = [];
  let server;
  let store;
  const close = async () => {
    await server?.close();
    server = null;
    await store?.close();
    store = null;
  };
  const reopen = async () => {
    await close();
    store = await createLinoTextStore(file);
    configureStore?.(store);
    server = await startServer({
      store,
      storeDir: folder,
      telegramAccount: accountForStore?.(store) ?? false,
      enableSync: false,
      enableHandlers: false,
      automations: {
        scheduler: false,
        send: async (outgoing) => {
          const { source, chat, text } = outgoing;
          const linkChat = source === 'hh' ? message.chat : chat;
          attempts.push(outgoing);
          const outcome = await onIssue?.(outgoing);
          if (outcome) {
            return outcome;
          }
          return {
            via: source === 'hh' ? 'browser' : 'api',
            link: {
              ...message,
              id: `msg:${source}:${linkChat}:102`,
              tokens: ['message', source, linkChat],
              source,
              chat: linkChat,
              sender: 'me',
              outgoing: true,
              body: text,
              delivery: 'delivered',
            },
          };
        },
      },
    });
    return store;
  };
  const request = (input, binary = false) =>
    cliServerClient(`http://127.0.0.1:${server.port}`, binary)(
      '/api/send',
      input
    );
  const send = async (input = draft, binary = false) => {
    const preview = await request(input, binary);
    assert.equal(preview.status, 428);
    assert.equal(preview.answer.preview.text, input.text);
    return request(
      { ...input, confirmToken: preview.answer.confirm.token },
      binary
    );
  };
  try {
    await reopen();
    await store.put(message);
    await verify({ request, send, reopen, attempts, store });
  } finally {
    await close();
    await rm(folder, { recursive: true, force: true });
  }
};

test(
  'a confirmed HeadHunter message keeps its receipt and send ID after reopening the store',
  { timeout: 15000 },
  async () => {
    await withRestart(async ({ send, reopen, attempts, store }) => {
      const [first, concurrent] = await Promise.all([
        send(),
        send(draft, true),
      ]);
      assert.equal(first.status, 200);
      assert.equal(concurrent.status, 200);
      assert.equal(first.answer.link?.delivery, 'delivered');
      assert.equal(concurrent.answer.link?.id, first.answer.link.id);
      const [receipt] = await store.query(
        (link) => link.tokens?.[0] === 'chat-send'
      );
      assert.equal(receipt?.state, 'sent');
      assert.equal(JSON.stringify(receipt).includes(draft.text), false);
      await reopen();
      const retry = await send(draft, true);
      assert.equal(retry.status, 200);
      assert.equal(retry.answer.link?.id, first.answer.link.id);
      assert.equal(retry.answer.link?.delivery, 'delivered');
      assert.equal(attempts.length, 1);
      const conflict = await send({ ...draft, text: 'I will come on Monday.' });
      assert.equal(conflict.status, 409);
      assert.equal(conflict.answer.code, 'send-id-conflict');
      assert.equal(attempts.length, 1);
    });
  }
);

test(
  'an uncertain HeadHunter message stays uncertain after reopening the store',
  { timeout: 15000 },
  async () => {
    await withRestart(
      async ({ send, reopen, attempts }) => {
        assert.equal((await send()).answer.code, 'send-unknown');
        await reopen();
        assert.equal((await send(draft, true)).answer.code, 'send-unknown');
        assert.equal(attempts.length, 1);
      },
      {
        onIssue: () => {
          throw Object.assign(
            new Error('HeadHunter did not confirm delivery.'),
            {
              code: 'send-unknown',
              ambiguous: true,
            }
          );
        },
      }
    );
  }
);

test(
  'the server flushes a reservation before dispatch and permits a definite retry',
  { timeout: 15000 },
  async () => {
    let reservationWritable = true;
    let flushes = 0;
    await withRestart(
      async ({ send, attempts, store }) => {
        const unavailable = await send();
        assert.equal(unavailable.answer.code, 'outbox-unavailable');
        assert.equal(attempts.length, 0);
        reservationWritable = true;
        await store.delete(message.id);
        assert.equal((await send()).answer.code, 'unsupported-target');
        assert.equal(attempts.length, 0);
        const [pending] = await store.query(
          (link) => link.tokens?.[0] === 'chat-send'
        );
        assert.equal(pending, undefined);
        await store.put(message);
        assert.equal((await send()).answer.status, 'sent');
        assert.equal(attempts.length, 1);
      },
      {
        configureStore: (store) => {
          reservationWritable = false;
          store.flushLog = async () => {
            if (!reservationWritable) {
              throw new Error('The log is unavailable');
            }
            await store.flush();
            flushes++;
          };
        },
        onIssue: () => assert.equal(flushes, 3),
      }
    );
  }
);

test(
  'a lost local receipt write preserves the accepted result and blocks redispatch on reopen',
  { timeout: 15000 },
  async () => {
    await withRestart(
      async ({ send, reopen, attempts }) => {
        const first = await send();
        assert.equal(first.answer.link?.delivery, 'delivered');
        const store = await reopen();
        assert.equal(
          (await store.get(first.answer.link.id))?.delivery,
          'delivered'
        );
        assert.equal((await send(draft, true)).answer.code, 'send-unknown');
        assert.equal(attempts.length, 1);
      },
      {
        configureStore: (store) => {
          const update = store.update.bind(store);
          store.update = (id, change, options) =>
            update(
              id,
              (previous) => {
                const next = change(previous);
                if (next.tokens?.[0] === 'chat-send' && next.state === 'sent') {
                  throw new Error('The receipt could not be committed');
                }
                return next;
              },
              options
            );
        },
      }
    );
  }
);

const providerDraft = (source, fields) => ({
  source,
  chat: '7',
  text: 'A reviewed answer for this chat.',
  clientId: 'reviewed-provider-reply',
  ...fields,
});

test(
  'confirmed Telegram and VK messages replay by send ID across restart without dispatch',
  { timeout: 15000 },
  async () => {
    const telegram = providerDraft('telegram');
    const vk = providerDraft('vk');
    await withRestart(async ({ send, reopen, attempts, store }) => {
      const first = await send(telegram);
      const other = await send(vk, true);
      assert.equal(first.answer.link.source, 'telegram');
      assert.equal(other.answer.link.source, 'vk');
      await reopen();
      const known = await send(telegram, true);
      assert.equal(known.status, 200);
      assert.equal(known.answer.link.id, first.answer.link.id);
      assert.equal((await send(vk)).answer.link.id, other.answer.link.id);
      assert.equal(attempts.length, 2);
      const conflict = await send({
        ...vk,
        text: 'Different reviewed answer.',
      });
      assert.equal(conflict.status, 409);
      assert.equal(conflict.answer.code, 'send-id-conflict');
      const receipts = await store.query(
        (link) => link.tokens?.[0] === 'chat-send'
      );
      assert.equal(receipts.length, 2);
      assert.equal(JSON.stringify(receipts).includes(vk.text), false);
    });
  }
);

test(
  'an uncertain VK message stays reserved while a definite Telegram refusal can be retried',
  { timeout: 15000 },
  async () => {
    const vk = providerDraft('vk');
    const telegram = providerDraft('telegram');
    let refuseTelegram = true;
    await withRestart(
      async ({ send, reopen, attempts }) => {
        assert.equal((await send(vk)).answer.code, 'send-unknown');
        assert.equal((await send(telegram)).answer.code, 'flood-wait');
        await reopen();
        assert.equal((await send(vk, true)).answer.code, 'send-unknown');
        assert.equal(attempts.length, 2);
        refuseTelegram = false;
        assert.equal(
          (await send(telegram, true)).answer.link.source,
          'telegram'
        );
        assert.deepEqual(
          attempts.map(({ source }) => source),
          ['vk', 'telegram', 'telegram']
        );
      },
      {
        onIssue: ({ source }) => {
          if (source === 'vk') {
            throw Object.assign(new Error('The peer stopped responding.'), {
              code: 'network-unknown',
              ambiguous: true,
            });
          }
          if (refuseTelegram) {
            throw Object.assign(new Error('Provider confirmed a rate limit.'), {
              code: 'flood-wait',
              retryAfter: 15,
            });
          }
        },
      }
    );
  }
);

test(
  'a provider-scheduled Telegram message retains its receipt after restart',
  { timeout: 15000 },
  async () => {
    const input = providerDraft('telegram', {
      scheduleDate: Math.floor(Date.now() / 1000) + 3600,
    });
    await withRestart(
      async ({ send, reopen, attempts }) => {
        const first = await send(input, true);
        assert.equal(first.answer.scheduled, true);
        assert.deepEqual(first.answer.links, []);
        await reopen();
        const replay = await send(input);
        assert.equal(replay.answer.scheduled, true);
        assert.deepEqual(replay.answer.links, []);
        assert.equal(attempts.length, 1);
      },
      { onIssue: () => ({ via: 'api', scheduled: true }) }
    );
  }
);

test(
  'an expired Telegram schedule recovers only the original receipt',
  { timeout: 15000 },
  async () => {
    const now = Date.now;
    const input = providerDraft('telegram', {
      scheduleDate: Math.floor(now() / 1000) + 3600,
    });
    await withRestart(
      async ({ request, send, reopen, attempts }) => {
        assert.equal((await send(input)).answer.scheduled, true);
        const newDraft = { ...input, clientId: 'new-schedule' };
        const preview = await request(newDraft);
        assert.equal(preview.status, 428);
        Date.now = () => (input.scheduleDate + 11) * 1000;
        try {
          const expired = await request({
            ...newDraft,
            confirmToken: preview.answer.confirm.token,
          });
          assert.equal(expired.status, 400);
          assert.equal(expired.answer.code, 'bad-schedule');
          await reopen();
          const replay = await send(input, true);
          assert.equal(replay.status, 200);
          assert.equal(replay.answer.scheduled, true);
          for (const draft of [
            newDraft,
            { ...input, text: 'Different draft.' },
            { ...input, clientId: undefined },
          ]) {
            const refused = await request(draft, true);
            assert.equal(refused.status, 400);
            assert.equal(refused.answer.code, 'bad-schedule');
          }
          assert.equal(attempts.length, 1);
        } finally {
          Date.now = now;
        }
      },
      { onIssue: () => ({ via: 'api', scheduled: true }) }
    );
  }
);

test(
  'a Telegram schedule that expires while reserving is refused before dispatch',
  { timeout: 15000 },
  async () => {
    const now = Date.now;
    const input = providerDraft('telegram', {
      scheduleDate: Math.floor(now() / 1000) + 3600,
    });
    await withRestart(
      async ({ send, attempts, store }) => {
        try {
          const refused = await send(input);
          assert.equal(refused.status, 400);
          assert.equal(refused.answer.code, 'bad-schedule');
          assert.equal(attempts.length, 0);
          const reservations = await store.query(
            (link) => link.tokens?.[0] === 'chat-send'
          );
          assert.deepEqual(reservations, []);
        } finally {
          Date.now = now;
        }
      },
      {
        configureStore: (store) => {
          store.flushLog = async () => {
            await store.flush();
            Date.now = () => (input.scheduleDate + 11) * 1000;
          };
        },
      }
    );
  }
);

test(
  'a confirmed Telegram continuation returns the current edit without editing again after restart',
  { timeout: 15000 },
  async () => {
    const input = providerDraft('telegram', {
      continueLast: true,
      chat: '-1007',
    });
    let edits = 0;
    await withRestart(
      async ({ send, reopen, attempts }) => {
        const first = await send(input);
        assert.equal(first.answer.edited, true);
        assert.equal(first.answer.link.body, input.text);
        const store = await reopen();
        await store.put({
          ...first.answer.link,
          body: 'A later deliberate edit.',
        });
        const replay = await send(input, true);
        assert.equal(replay.answer.edited, true);
        assert.equal(replay.answer.link.body, 'A later deliberate edit.');
        assert.equal(edits, 1);
        assert.equal(attempts.length, 0);
      },
      {
        accountForStore: (store) => ({
          status: async () => ({ connected: true, kind: 'user' }),
          stop: async () => {},
          continueMessage: async ({ source, chat, text }) => {
            edits++;
            const link = {
              id: `msg:${source}:${chat}:501`,
              tokens: ['message', source, chat],
              source,
              chat,
              body: text,
            };
            await store.put(link);
            return { edited: true, link };
          },
        }),
      }
    );
  }
);

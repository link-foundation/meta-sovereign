import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { installHhComposer } from '../../../experiments/issue-56/hh-manual-chat-fixture.mjs';
import { runCli } from '../../src/cli/index.js';
import { startServer } from '../../src/server/index.js';
import { createMemoryStore } from '../../src/storage/universal.js';
import {
  decodeWire,
  LINO_BINARY,
  LINO_TEXT,
} from '../../src/transport/lino.js';
import { launchHhImportFixture } from './e2e-hh-browser-import.mjs';
import { createWirePost } from './http-wire.mjs';

const jobState = (page, state) =>
  page.locator(`[data-auto-import-state="${state}"]`);

const receipt = (response) =>
  response.request().method() === 'POST' &&
  new URL(response.url()).pathname === '/api/message/read';

const readReceipt = async (response) =>
  decodeWire(await response.body(), response.headers()['content-type']);

const capture = async (page, base, provider, url) => {
  await page.goto(`${base}/#conn-hh`);
  await jobState(page, 'waiting').waitFor();
  await provider.goto(url);
  const button = page.getByRole('button', { name: 'Capture this chat' });
  const response = page.waitForResponse((r) => r.url().endsWith('/capture'));
  await button.click();
  assert.equal((await response).status(), 200);
  await jobState(page, 'waiting').waitFor();
};

const screenshot = (page, state) =>
  process.env.HH_IMPORT_READ_SCREENSHOTS === '1'
    ? page.screenshot({
        path: `docs/screenshots/issue-56-hh-browser-import-read-${state}.png`,
      })
    : Promise.resolve();

const sendFromChat = async ({ page, provider, store }) => {
  await installHhComposer(provider);
  const text = 'Thank you. I can meet on Wednesday.';
  const composer = page.locator('.chat-composer textarea');
  const sent = page.waitForResponse(
    (res) => res.url().endsWith('/api/send') && res.status() !== 428
  );
  await composer.fill(text);
  await composer.press('Enter');
  const answer = await readReceipt(await sent);
  const bubble = (state) =>
    page.locator(`[data-delivery="${state}"]`).filter({ hasText: text });
  if (process.env.HH_IMPORT_SEND_BEFORE === '1') {
    await bubble('failed').waitFor();
    if (process.env.HH_IMPORT_SEND_SCREENSHOTS === '1') {
      await page.screenshot({
        path: 'docs/screenshots/issue-56-hh-browser-import-send-before.png',
      });
    }
  }
  assert.equal(answer.status, 'sent', answer.error);
  await bubble('sent').waitFor();
  assert.equal(answer.link.id, 'msg:hh:web:7:102');
  assert.equal((await store.get(answer.link.id)).delivery, 'delivered');
  assert.equal(await store.get('msg:hh:7:102'), null);
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 1);
  if (process.env.HH_IMPORT_SEND_SCREENSHOTS === '1') {
    await page.screenshot({
      path: 'docs/screenshots/issue-56-hh-browser-import-send-after.png',
    });
  }
};

const archiveSend = (base, type) => {
  const post = createWirePost(base, '/api', type);
  return async (options) => {
    const draft = {
      source: 'hh',
      chat: 'web:7',
      hhBrowserMessage: 'msg:hh:web:7:101',
      text: 'A second message from the archive',
      ...options,
    };
    const { status, answer } = await post('/send', draft);
    assert.equal(status, 428);
    return post('/send', { ...draft, confirmToken: answer.confirm.token });
  };
};

const verifySendRefusals = async ({ base, provider, store }) => {
  const send = archiveSend(base, LINO_TEXT);
  const missing = await send({ hhBrowserMessage: undefined });
  assert.equal(missing.answer.code, 'unsupported-target');
  const post = createWirePost(base, '/api', LINO_TEXT);
  const reply = await post('/send', {
    source: 'hh',
    chat: 'web:7',
    hhBrowserMessage: 'msg:hh:web:7:101',
    replyTo: 'msg:hh:web:7:101',
    text: 'A quoted reply',
  });
  assert.equal(reply.status, 400);
  assert.equal(reply.answer.code, 'bad-reply');
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 1);
  const composer = provider.getByRole('textbox', { name: 'Provider composer' });
  await composer.fill('Keep this provider draft');
  const held = await send({ clientId: 'owner-draft' });
  assert.equal(held.answer.code, 'answer-draft-preserved');
  assert.equal(await composer.inputValue(), 'Keep this provider draft');
  await composer.clear();
  await installHhComposer(provider, 'pending');
  for (let repeat = 0; repeat < 2; repeat += 1) {
    const uncertain = await send({ clientId: 'uncertain-native-send' });
    assert.equal(uncertain.answer.code, 'send-unknown');
  }
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 2);
  assert.equal(await store.get('msg:hh:web:7:103'), null);

  await provider.goto('https://hh.ru/chat/8?read-import');
  await installHhComposer(provider);
  const binary = archiveSend(base, LINO_BINARY);
  const wrong = await binary({ clientId: 'other-import-pane' });
  assert.equal(wrong.answer.code, 'answer-chat-unverified');
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 0);
};

const operatorRead = async ({ page, base, provider, store }) => {
  const composer = provider.getByRole('textbox', { name: 'Provider composer' });
  await composer.fill('Unsent owner draft');
  await composer.evaluate((element) => element.setSelectionRange(2, 8));
  await page.goto(`${base}/#/operator`);
  await page.locator('[data-operator-chat="hh:web:7"]').waitFor();
  await page.locator('[data-row="msg:hh:web:7:101"]').waitFor();
  const response = page.waitForResponse(receipt);
  await page.locator('[data-action="operator-done"]').click();
  const result = await response;
  if (process.env.HH_IMPORT_READ_BEFORE === '1') {
    await page
      .getByText('Could not mark this conversation read.', { exact: false })
      .waitFor();
    await screenshot(page, 'before');
  }
  assert.equal(result.status(), 200, 'Operator receives the native receipt');
  const body = await readReceipt(result);
  assert.equal(body.read, true);
  assert.equal(body.readState.id, 'read:hh:web:7');
  assert.equal((await store.get('read:hh:web:7')).unreadCount, 0);
  assert.deepEqual(
    await composer.evaluate((element) => [
      element.value,
      element.selectionStart,
      element.selectionEnd,
    ]),
    ['Unsent owner draft', 2, 8]
  );
  assert.equal(await provider.evaluate(() => globalThis.fixture.reads), 1);
  await page
    .locator('[data-operator-chat="hh:web:7"]')
    .waitFor({ state: 'hidden' });
  await screenshot(page, 'after');
};

const rejectOtherPanes = async (base, provider, store) => {
  const post = createWirePost(base, '/api/message', LINO_TEXT);
  for (const url of [
    'https://hh.ru/chat/8?read-import',
    'https://hh.ru/chat/7?read-import&second-chat',
  ]) {
    await provider.goto(url);
    const { answer } = await post('/read', { ids: ['msg:hh:web:7:101'] });
    assert.equal(answer.code, 'answer-chat-unverified');
    assert.equal(await provider.evaluate(() => globalThis.fixture.reads), 0);
    assert.equal((await store.get('read:hh:web:7')).unreadCount, 2);
  }
};

const allowPausingLinkEvents = (page) =>
  page.addInitScript(() => {
    globalThis.EventSource = new Proxy(globalThis.EventSource, {
      construct(Target, args) {
        const stream = new Target(...args);
        if (new URL(args[0]).pathname === '/api/events') {
          const listen = stream.addEventListener.bind(stream);
          stream.addEventListener = (name, handler, ...options) => {
            const deliver = (event) => {
              if (!globalThis.hhReadLinkEventsPaused) {
                handler(event);
              }
            };
            listen(name, name === 'link' ? deliver : handler, ...options);
          };
        }
        return stream;
      },
    });
  });

const chatRead = async ({ page, provider, store }) => {
  await page.bringToFront();
  await page.evaluate(() => {
    globalThis.hhReadLinkEventsPaused = true;
    globalThis.localStorage.setItem('metaSovereignReadReceipts', 'on');
    globalThis.location.hash = '/chat';
  });
  try {
    const row = page.locator('[data-chat="hh:web:7"]');
    await row.locator('[data-unread="2"]').waitFor();
    const response = page.waitForResponse(receipt);
    await row.click();
    const answer = await readReceipt(await response);
    assert.equal(answer.read, true);
    assert.equal(answer.readState.unreadCount, 0);
    assert.equal((await store.get('read:hh:web:7')).unreadCount, 0);
    assert.equal(await provider.evaluate(() => globalThis.fixture.reads), 1);
    await row
      .locator('[data-unread]')
      .waitFor({ state: 'hidden', timeout: 5000 });
    await row.waitFor({ state: 'visible' });
    await screenshotChatRead(page, 'after');
  } catch (error) {
    await screenshotChatRead(page, 'before');
    throw error;
  } finally {
    await page.evaluate(() => {
      globalThis.hhReadLinkEventsPaused = false;
    });
  }
};

const screenshotChatRead = (page, state) =>
  process.env.HH_IMPORT_CHAT_READ_SCREENSHOTS
    ? page.screenshot({
        path: path.join(
          process.env.HH_IMPORT_CHAT_READ_SCREENSHOTS,
          `${state}.png`
        ),
      })
    : Promise.resolve();

const verifyChatCli = async ({ page, base, provider, store }, dir) => {
  await capture(page, base, provider, 'https://hh.ru/chat/8?read-import');
  const argsFor = (args) => ['chat', ...args, `--url=${base}`];
  const run = async (args, exit = 0) => {
    const output = [];
    assert.equal(
      await runCli(argsFor(args), { log: (value) => output.push(value) }),
      exit,
      output.join('\n')
    );
    return output.at(-1);
  };
  const inbound = 'msg:hh:web:8:101';
  const read = await run(['read', `--id=${inbound}`, '--binary']);
  assert.deepEqual(decodeWire(read, LINO_TEXT), {
    id: inbound,
    read: true,
    via: 'browser',
    unreadCount: 0,
  });
  assert.equal(await provider.evaluate(() => globalThis.fixture.reads), 1);
  const file = path.join(dir, 'chat-reply.txt');
  const body = 'Thank you.\nI will bring the requested documents.';
  await writeFile(file, body);
  const send = [
    'send',
    '--source=hh',
    '--chat=web:8',
    `--reference=${inbound}`,
    '--client-id=confirmed-cli-chat',
    `--text-file=${file}`,
  ];
  await installHhComposer(provider);
  await run(send, 1);
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 0);
  for (const flags of [[], ['--binary']]) {
    const output = await run([...send, '--confirm', ...flags]);
    assert.equal(output.includes('requested documents'), false);
    const result = decodeWire(output, LINO_TEXT);
    assert.equal(result.status, 'sent');
    assert.equal(result.id, 'msg:hh:web:8:102');
    assert.equal(result.delivery, 'delivered');
  }
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 1);
  assert.equal((await store.get('msg:hh:web:8:102')).body, body);
  await writeFile(file, 'A different message');
  const changed = await run([...send, '--confirm'], 1);
  assert.equal(decodeWire(changed, LINO_TEXT).code, 'send-id-conflict');
  assert.equal(await provider.evaluate(() => globalThis.fixture.textSends), 1);
};

export const verifyHhImportRead = async (page) => {
  const store = createMemoryStore();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'hh-import-read-'));
  let provider;
  let opens = 0;
  const server = await startServer({
    port: 0,
    tls: false,
    localUi: true,
    storeDir: dir,
    store,
    enableSync: false,
    enableHandlers: false,
    telegramAccount: false,
    automations: {
      scheduler: false,
      browser: {
        choiceReceiptMs: 1200,
        pollMs: 50,
        openSession: () => {
          opens += 1;
          throw new Error('This operation must use the open import browser');
        },
      },
    },
    autoImportLauncher: async ({ url }) => {
      const session = await launchHhImportFixture(page.context(), url);
      provider = session.page;
      return session;
    },
  });
  const base = `http://127.0.0.1:${server.port}`;
  try {
    await allowPausingLinkEvents(page);
    await page.goto(`${base}/#conn-hh`);
    await page.getByRole('button', { name: 'Open browser' }).click();
    await jobState(page, 'waiting').waitFor();
    const url = 'https://hh.ru/chat/7?read-import';
    await capture(page, base, provider, url);
    const state = { page, base, provider, store };
    await operatorRead(state);
    await capture(page, base, provider, url);
    await rejectOtherPanes(base, provider, store);
    await provider.goto(url);
    await chatRead(state);
    await sendFromChat(state);
    await verifySendRefusals(state);
    await verifyChatCli(state, dir);
    assert.equal(opens, 0);
    assert.equal(await store.get('secret:hh:access-token'), null);
  } finally {
    await server.close();
    await rm(dir, { recursive: true, force: true });
  }
};

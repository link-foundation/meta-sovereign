import { it } from 'test-anywhere';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import {
  attachDesktopTerminal,
  connectPty,
  startPty,
} from '../electron/desktop-terminal.js';

it('requires the owned main frame and a fresh folder choice for each shell', async () => {
  const origin = 'http://127.0.0.1:1234';
  const senderFrame = { url: origin };
  const sender = { mainFrame: senderFrame, isDestroyed: () => false };
  const parent = { webContents: sender };
  const event = { sender, senderFrame };
  const launched = [];
  let handle, resolve;
  const detach = attachDesktopTerminal({
    parent,
    origin,
    ipcMain: {
      handle: (_, fn) => {
        handle = fn;
      },
      removeHandler: () => {
        handle = null;
      },
    },
    dialog: {
      showOpenDialog: () =>
        new Promise((done) => {
          resolve = done;
        }),
    },
    launch: ({ cwd }) => launched.push(cwd),
  });
  assert.equal(
    await handle({ ...event, senderFrame: { url: origin } }),
    'unavailable'
  );
  senderFrame.url = 'https://example.test/';
  assert.equal(await handle(event), 'unavailable');
  senderFrame.url = origin;
  const pending = handle(event);
  assert.equal(await handle(event), 'unavailable');
  resolve({ canceled: true });
  assert.equal(await pending, 'cancelled');
  const chosen = handle(event, 'ignored path', 'ignored command');
  resolve({ filePaths: [tmpdir()] });
  assert.equal(await chosen, 'opened');
  const stale = handle(event);
  detach();
  resolve({ filePaths: [tmpdir()] });
  assert.equal(await stale, 'unavailable');
  assert.equal(handle, null);
  assert.deepEqual(launched, [tmpdir()]);
});

it('only the isolated terminal can resize or write, and navigation ends the session', () => {
  const ipc = new EventEmitter();
  const sent = [];
  const senderFrame = {
    url: new URL('../electron/desktop-terminal.html', import.meta.url).href,
  };
  const contents = Object.assign(new EventEmitter(), {
    mainFrame: senderFrame,
    ipc,
    isDestroyed: () => false,
    send: (...args) => sent.push(args),
  });
  const input = [];
  let data;
  const pty = startPty(tmpdir(), (_, args, options) => {
    assert.deepEqual(args, []);
    assert.equal(options.cwd, tmpdir());
    assert.equal(options.env.MS_AGENT_COMMANDER, undefined);
    return {
      write: (text) => input.push(text),
      resize: (...size) => input.push(size),
      onData: (cb) => {
        data = cb;
      },
      onExit: () => {},
      kill: () => input.push('closed'),
    };
  });
  connectPty(contents, pty);
  const emit = (...args) =>
    ipc.emit('terminal:input', { senderFrame }, ...args);
  ipc.emit(
    'terminal:input',
    { senderFrame: { ...senderFrame } },
    'write',
    'untrusted'
  );
  emit('resize', -1, 40);
  emit('resize', 80, 24);
  emit('write', 'ok');
  data('result');
  contents.emit('did-start-navigation');
  contents.emit('destroyed');
  emit('write', 'too late');
  data('discard');
  assert.deepEqual(input, [[80, 24], 'ok', 'closed']);
  assert.deepEqual(sent, [['terminal:output', 'data', 'result']]);
});

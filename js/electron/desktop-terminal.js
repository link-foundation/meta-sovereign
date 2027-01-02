import { setTimeout, clearTimeout } from 'node:timers';
import { fileURLToPath } from 'node:url';
import { isAbsolute } from 'node:path';
import { isOwnedMainFrame } from './owned-frame.js';

const page = new URL('./desktop-terminal.html', import.meta.url);
const preload = fileURLToPath(
  new URL('./terminal-preload.cjs', import.meta.url)
);
const channel = 'meta-sovereign:open-terminal';

// Only the isolated, local terminal window has a data channel. The web app
// can ask for a native folder picker, never specify a path or send input.
export const startPty = (cwd, spawn) => {
  const windows = process.platform === 'win32';
  const shell = windows ? process.env.ComSpec : process.env.SHELL;
  const executable =
    shell && isAbsolute(shell) ? shell : windows ? 'cmd.exe' : '/bin/sh';
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      /^(?:PATH|HOME|USER|SHELL|LANG|TEMP|TMP|TMPDIR|SystemRoot|USERPROFILE|APPDATA|LOCALAPPDATA|ComSpec|PATHEXT)$/i.test(
        key
      )
    )
  );
  return spawn(executable, [], {
    cwd,
    env: { ...env, TERM: 'xterm-256color' },
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
  });
};

const validSize = (value) =>
  Number.isInteger(value) && value > 0 && value <= 1000;
export const connectPty = (contents, pty) => {
  let live = true;
  let outstanding = 0;
  const send = (type, value) => {
    if (
      live &&
      !contents.isDestroyed() &&
      contents.mainFrame.url === page.href
    ) {
      contents.send('terminal:output', type, value);
    }
  };
  pty.onData((text) => {
    send('data', text);
    outstanding += text.length;
    if (outstanding > 262144) {
      pty.pause();
    }
  });
  pty.onExit(({ exitCode }) => {
    send('exit', exitCode);
    live = false;
  });
  contents.ipc.on('terminal:input', (event, action, value, rows) => {
    if (
      !live ||
      event.senderFrame !== contents.mainFrame ||
      contents.mainFrame.url !== page.href
    ) {
      return;
    }
    try {
      if (
        action === 'write' &&
        typeof value === 'string' &&
        value.length <= 65536
      ) {
        pty.write(value);
      } else if (action === 'resize' && validSize(value) && validSize(rows)) {
        pty.resize(value, rows);
      } else if (action === 'ack' && Number.isInteger(value) && value > 0) {
        outstanding = Math.max(0, outstanding - value);
        if (outstanding < 65536) {
          pty.resume();
        }
      }
    } catch {
      // A resize can race the native exit notification.
      send('exit', 'unavailable');
      close();
    }
  });
  const close = () => {
    if (live) {
      live = false;
      pty.kill();
    }
  };
  contents.once('destroyed', close);
  contents.once('render-process-gone', close);
  contents.once('did-start-navigation', close);
  return close;
};

const openWindow = async ({ BrowserWindow, parent, cwd }) => {
  const win = new BrowserWindow({
    parent,
    width: 850,
    height: 520,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#141414',
    webPreferences: {
      preload,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      partition: 'desktop-terminal',
    },
  });
  const contents = win.webContents;
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event) => event.preventDefault());
  try {
    const { default: pty } = await import('@lydell/node-pty');
    const initialized = new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 10000);
      const finish = (ready) => {
        clearTimeout(timer);
        resolve(ready);
      };
      contents.once('destroyed', () => finish(false));
      contents.ipc.once('terminal:initialized', (event) =>
        finish(event.senderFrame === contents.mainFrame)
      );
    });
    await win.loadFile(fileURLToPath(page));
    if (
      !(await initialized) ||
      win.isDestroyed() ||
      contents.mainFrame.url !== page.href ||
      parent.isDestroyed()
    ) {
      throw new Error('Terminal window unavailable');
    }
    const session = startPty(cwd, pty.spawn);
    connectPty(contents, session);
    contents.send('terminal:output', 'ready');
    win.show();
  } catch (error) {
    if (!win.isDestroyed()) {
      win.destroy();
    }
    throw error;
  }
};

export const attachDesktopTerminal = ({
  ipcMain,
  parent,
  origin,
  BrowserWindow,
  dialog,
  launch = openWindow,
}) => {
  let active = true;
  let picking = false;
  const owned = (event) =>
    active && isOwnedMainFrame(event, parent.webContents, origin);
  ipcMain.handle(channel, async (event) => {
    if (picking || !owned(event)) {
      return 'unavailable';
    }
    picking = true;
    try {
      const { canceled, filePaths } = await dialog.showOpenDialog(parent, {
        title: 'Choose a folder for a local shell with your system permissions',
        buttonLabel: 'Start local shell',
        properties: ['openDirectory'],
      });
      if (canceled) {
        return 'cancelled';
      }
      if (!owned(event) || !isAbsolute(filePaths[0])) {
        return 'unavailable';
      }
      await launch({ BrowserWindow, parent, cwd: filePaths[0] });
      return 'opened';
    } catch {
      return 'unavailable';
    } finally {
      picking = false;
    }
  });
  return () => {
    active = false;
    ipcMain.removeHandler(channel);
  };
};

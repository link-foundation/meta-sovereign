import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  mkdtemp,
  mkdir,
  readdir,
  readFile,
  writeFile,
  rm,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatIndented } from 'lino-objects-codec';
import { desktopConfiguration } from '../electron/configuration.js';
import { startDesktop, createMainWindow } from '../electron/main.js';
import {
  readDesktopUiPort,
  rememberDesktopUiPort,
} from '../electron/ui-port.js';
import { attachLocalCertificate } from '../electron/local-certificate.js';
import { makeLocalCertificate } from '../src/server/local-tls.js';
import { certificateFingerprint } from '../src/server/local-key.js';

const fixture = async (run) => {
  const cwd = await mkdtemp(join(tmpdir(), 'desktop-configuration-'));
  const globalDir = join(cwd, 'user');
  const localDir = join(cwd, 'local');
  await mkdir(globalDir);
  await mkdir(localDir);
  const put = (scope, server) =>
    writeFile(
      join(scope === 'global' ? globalDir : localDir, 'config.lino'),
      formatIndented({ id: 'configuration', obj: { server } })
    );
  try {
    await run({ cwd, globalDir, localDir, put });
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
};
const shell = (utilityProcess, directory = '/unused-desktop-fixture') => {
  const app = new EventEmitter();
  app.getPath = () => directory;
  app.whenReady = async () => {};
  const calls = { windows: [], closed: 0, options: null };
  class Window extends EventEmitter {
    static getAllWindows() {
      return calls.windows;
    }
    constructor() {
      super();
      calls.windows.push(this);
      this.webContents = { isDestroyed: () => false };
    }
    show() {}
    async loadURL(url) {
      calls.url = url;
    }
    destroy() {
      this.emit('closed');
    }
  }
  return {
    app,
    Window,
    calls,
    electronLoader: async () => ({
      app,
      BrowserWindow: Window,
      utilityProcess,
    }),
    updaterLoader: async () => null,
    serverLoader: async () => ({
      startServer: async (options) => {
        calls.options = options;
        return {
          port: options.port || 4321,
          close: async () => calls.closed++,
        };
      },
    }),
  };
};

test(
  'desktop layers the same readable files and explicit options with shell defaults',
  { timeout: 5000 },
  async () =>
    fixture(async (f) => {
      const empty = await desktopConfiguration([], { ...f, env: {} });
      assert.equal(empty.port, 0);
      assert.equal(empty.rememberLocalUiPort, true);
      assert.equal(empty.localUi, true);
      assert.equal(empty.tls, false);
      assert.deepEqual(empty.uiDefaults, {});
      assert.deepEqual(empty.vacancies, { vacancyCacheDir: null });
      await f.put('global', {
        port: 8787,
        verbose: true,
        backupKeep: 5,
        theme: 'dark',
        language: 'en',
      });
      await f.put('local', {
        verbose: false,
        backupIntervalHours: 0.5,
        recoveryFormats: 'text,binary',
        jsonCompatibility: false,
        language: 'ru',
      });
      await writeFile(
        join(f.cwd, '.lenv'),
        'VACANCY_CACHE_DIR: file-archive\n'
      );
      const argv = [
        '--port=9001',
        '--store=private-fixture-store',
        '--language=zh',
        '--vacancy-cache-dir=explicit-archive',
      ];
      const original = [...argv];
      const result = await desktopConfiguration(argv, { ...f, env: {} });
      assert.deepEqual(result, {
        port: 9001,
        rememberLocalUiPort: false,
        localUi: true,
        tls: false,
        verbose: false,
        backups: { intervalHours: 0.5, keep: 5, formats: ['text', 'binary'] },
        jsonCompatibility: false,
        storeDir: 'private-fixture-store',
        uiDefaults: { theme: 'dark', language: 'zh' },
        vacancies: { vacancyCacheDir: join(f.cwd, 'explicit-archive') },
      });
      assert.deepEqual(argv, original);
      const file = await desktopConfiguration([], { ...f, env: {} });
      assert.deepEqual(file.uiDefaults, { theme: 'dark', language: 'ru' });
      assert.equal(file.vacancies.vacancyCacheDir, join(f.cwd, 'file-archive'));
      const environment = await desktopConfiguration([], {
        ...f,
        env: { VACANCY_CACHE_DIR: 'environment-archive' },
      });
      assert.equal(
        environment.vacancies.vacancyCacheDir,
        join(f.cwd, 'environment-archive')
      );
    })
);

test(
  'desktop retains explicit hosted UI, TLS, origins and selected-file values',
  { timeout: 5000 },
  async () =>
    fixture(async (f) => {
      await f.put('local', {
        localUi: false,
        tls: true,
        allowOrigin: 'https://example.invalid',
        uiUrl: 'https://example.invalid/app/',
        jsonCompatibility: true,
      });
      const result = await desktopConfiguration(
        ['--app-config=local/config.lino', '--json-compatibility=false'],
        f
      );
      assert.equal(result.localUi, false);
      assert.equal(result.port, 8787);
      assert.equal(result.tls, process.env.MS_TLS !== 'off');
      assert.equal(result.allowOrigins, 'https://example.invalid');
      assert.equal(result.uiUrl, 'https://example.invalid/app/');
      assert.equal(result.jsonCompatibility, false);
    })
);

test(
  'actual desktop startup passes layered values before opening its runtime',
  { timeout: 5000 },
  async () =>
    fixture(async (f) => {
      await f.put('global', { port: 8787, verbose: true, backupKeep: 5 });
      await f.put('local', { verbose: false, backupKeep: 0 });
      const s = shell();
      const lifecycle = await startDesktop({
        ...s,
        argv: ['--port=9001', '--vacancy-cache-dir=runtime-archive'],
        configuration: { ...f, env: {} },
      });
      try {
        assert.equal(s.calls.options.port, 9001);
        assert.equal(s.calls.options.verbose, false);
        assert.equal(s.calls.options.backups.keep, 0);
        assert.equal(s.calls.options.localUi, true);
        assert.equal(s.calls.options.tls, false);
        assert.deepEqual(s.calls.options.vacancies, {
          vacancyCacheDir: join(f.cwd, 'runtime-archive'),
        });
        assert.equal(s.calls.url, 'http://127.0.0.1:9001/');
      } finally {
        await lifecycle.close();
        lifecycle.dispose();
      }
      assert.equal(s.calls.closed, 1);
    })
);

test(
  'desktop keeps its default local UI origin across launches',
  { timeout: 5000 },
  async () =>
    fixture(async (f) => {
      const launch = async (argv) => {
        const s = shell(undefined, f.cwd);
        const lifecycle = await startDesktop({
          ...s,
          argv,
          configuration: { ...f, env: {} },
        });
        await lifecycle.close();
        lifecycle.dispose();
        return [s.calls.options.port, s.calls.url];
      };

      assert.deepEqual(await launch([]), [0, 'http://127.0.0.1:4321/']);
      assert.deepEqual(await launch([]), [4321, 'http://127.0.0.1:4321/']);
      assert.deepEqual(await launch(['--port=9001']), [
        9001,
        'http://127.0.0.1:9001/',
      ]);
      assert.deepEqual(await launch(['--port=0']), [
        0,
        'http://127.0.0.1:4321/',
      ]);
      assert.deepEqual(await launch(['--local-ui=false']), [
        8787,
        'http://127.0.0.1:8787/',
      ]);

      const s = shell(undefined, f.cwd);
      const busy = Object.assign(new Error('port already in use'), {
        code: 'EADDRINUSE',
      });
      const attempts = [];
      await assert.rejects(
        startDesktop({
          ...s,
          argv: [],
          configuration: { ...f, env: {} },
          serverLoader: async () => ({
            startServer: async ({ port }) => {
              attempts.push(port);
              throw busy;
            },
          }),
        }),
        { code: 'EADDRINUSE' }
      );
      assert.deepEqual(attempts, [4321]);
      assert.equal(s.calls.windows.length, 0);
      assert.equal(
        await readFile(join(f.cwd, 'desktop-ui-port'), 'utf8'),
        '4321\n'
      );
    })
);

test(
  'desktop startup preserves the first port saved by concurrent launches',
  { timeout: 5000 },
  async () =>
    fixture(async ({ cwd }) => {
      const directory = join(cwd, 'electron');
      assert.equal(await readDesktopUiPort(directory), 0);
      const ports = [4321, 5678];
      const writes = await Promise.allSettled(
        ports.map((port) => rememberDesktopUiPort(directory, port))
      );
      const winner = writes.findIndex(({ status }) => status === 'fulfilled');
      assert.ok(winner >= 0);
      const loser = writes[1 - winner];
      assert.equal(loser.status, 'rejected');
      assert.equal(loser.reason.code, 'EEXIST');
      assert.equal(await readDesktopUiPort(directory), ports[winner]);
      assert.deepEqual(await readdir(directory), ['desktop-ui-port']);

      await writeFile(join(directory, 'desktop-ui-port'), '4321\n\n');
      await assert.rejects(
        readDesktopUiPort(directory),
        /Invalid desktop-ui-port/
      );
    })
);

test(
  'desktop startup exposes the native runner without starting a process',
  { timeout: 5000 },
  async () =>
    fixture(async (configuration) => {
      let forks = 0;
      const s = shell({ fork: () => forks++ }, configuration.cwd);
      const lifecycle = await startDesktop({
        ...s,
        argv: [],
        configuration,
      });
      try {
        const { desktopRunner } = s.calls.options.runnerSessions;
        for (const action of [
          'prepare',
          'inspect',
          'status',
          'stop',
          'close',
        ]) {
          assert.equal(typeof desktopRunner[action], 'function');
        }
        await desktopRunner.close();
        assert.equal(forks, 0);
      } finally {
        await lifecycle.close();
        lifecycle.dispose();
      }
    })
);

test(
  'malformed or explicitly missing desktop configuration refuses before server import',
  { timeout: 5000 },
  async () =>
    fixture(async (f) => {
      await writeFile(
        join(f.globalDir, 'config.lino'),
        'private malformed configuration'
      );
      const s = shell();
      let imports = 0;
      const options = {
        ...s,
        argv: [],
        configuration: f,
        serverLoader: async () => {
          imports++;
          throw new Error('unexpected server import');
        },
      };
      await assert.rejects(startDesktop(options), {
        code: 'INVALID_APP_CONFIGURATION',
      });
      assert.equal(imports, 0);
      await rm(join(f.globalDir, 'config.lino'));
      await assert.rejects(
        startDesktop({ ...options, argv: ['--app-config=missing.lino'] }),
        { code: 'INVALID_APP_CONFIGURATION' }
      );
      assert.equal(imports, 0);
    })
);

test(
  'certificate exception requires the owned contents, exact origin and actual certificate',
  { timeout: 5000 },
  () => {
    const app = new EventEmitter();
    let destroyed = false;
    const contents = { isDestroyed: () => destroyed };
    const cert = makeLocalCertificate().cert;
    const other = makeLocalCertificate().cert;
    const origin = 'https://127.0.0.1:4321';
    const dispose = attachLocalCertificate({
      app,
      contents,
      origin,
      fingerprint: certificateFingerprint(cert),
    });
    const check = (sender, url, data) => {
      let accepted = false;
      let prevented = false;
      app.emit(
        'certificate-error',
        {
          preventDefault: () => {
            prevented = true;
          },
        },
        sender,
        url,
        'ERR_CERT_AUTHORITY_INVALID',
        { data },
        (value) => {
          accepted = value;
        }
      );
      return { accepted, prevented };
    };
    assert.deepEqual(check(contents, `${origin}/`, cert), {
      accepted: true,
      prevented: true,
    });
    for (const [sender, url, data] of [
      [{}, `${origin}/`, cert],
      [contents, 'https://127.0.0.1:4322/', cert],
      [contents, 'https://example.invalid/', cert],
      [contents, `${origin}/`, other],
      [contents, 'invalid', cert],
      [contents, `${origin}/`, 'invalid'],
    ]) {
      assert.deepEqual(check(sender, url, data), {
        accepted: false,
        prevented: false,
      });
    }
    destroyed = true;
    assert.equal(check(contents, `${origin}/`, cert).accepted, false);
    dispose();
    dispose();
    assert.equal(app.listenerCount('certificate-error'), 0);
    assert.throws(
      () => attachLocalCertificate({ app, contents, origin }),
      /fingerprint/
    );
  }
);

test(
  'TLS desktop window uses the secure owned origin and releases its exception',
  { timeout: 5000 },
  async () => {
    const s = shell();
    const win = await createMainWindow({
      app: s.app,
      BrowserWindow: s.Window,
      port: 4321,
      tls: { fingerprint: 'fixture' },
    });
    assert.equal(s.calls.url, 'https://127.0.0.1:4321/');
    assert.equal(s.app.listenerCount('certificate-error'), 1);
    win.destroy();
    assert.equal(s.app.listenerCount('certificate-error'), 0);
    class Broken extends s.Window {
      async loadURL() {
        throw new Error('synthetic load refusal');
      }
    }
    await assert.rejects(
      createMainWindow({
        app: s.app,
        BrowserWindow: Broken,
        port: 4321,
        tls: { fingerprint: 'fixture' },
      }),
      /synthetic load refusal/
    );
    assert.equal(s.app.listenerCount('certificate-error'), 0);
  }
);

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  mkdtemp,
  rm,
  readFile,
  stat,
  appendFile,
  mkdir,
  writeFile,
} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusWhenReady } from './helpers/rolling-cli-readiness.mjs';
import {
  controlAddress,
  requestServerControl,
} from '../src/server/rolling-control.js';
import {
  stageServerRelease,
  verifyRelease,
} from '../src/server/rolling-release.js';
import { workerArgs } from '../src/server/worker-client.js';
import {
  encodeWire,
  LINO_TEXT,
  readWireResponse,
} from '../src/transport/lino.js';
import { automationDefaultsFixture } from '../../experiments/issue-56/automation-defaults-fixture.mjs';
import {
  legacyNotation,
  legacyVacancy,
} from '../../experiments/issue-56/vacancy-legacy-fixture.mjs';

const cli = fileURLToPath(new URL('../bin/meta-sovereign.js', import.meta.url));
const invoke = (dir, extra = [], environment = {}) => {
  const child = spawn(
    process.execPath,
    [
      ...workerArgs(cli),
      'serve',
      `--store=${dir}`,
      '--port=0',
      '--tls=false',
      '--trust=false',
      '--open=false',
      '--quiet-logs',
      ...extra,
    ],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, ...environment },
    }
  );
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
  });
  const ended = new Promise((resolve) =>
    child.once('close', (code) => resolve({ code, output }))
  );
  return { child, ended, output: () => output };
};
test('default serve owns a stable host; repeated serve reuses it and applies UI changes through a prepared worker', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ms-cli-rolling-'));
  const first = invoke(dir);
  const started = globalThis.performance.now();
  let phase = 'initial host readiness';
  try {
    const initial = await statusWhenReady(dir);
    if (process.env.MS_LIFECYCLE_DEBUG === '1') {
      console.error(
        `[rolling-cli] initial host ready after ${Math.round(globalThis.performance.now() - started)} ms\n${first.output().slice(-8192)}`
      );
    }
    const info = JSON.parse(
      await readFile(path.join(dir, 'runtime/server.json'), 'utf8')
    );
    assert.equal(info.hostPid, first.child.pid);
    if (process.platform !== 'win32') {
      assert.equal((await stat(controlAddress(dir))).mode & 0o777, 0o600);
    }
    phase = 'repeated serve';
    const second = await invoke(dir).ended;
    assert.equal(second.code, 0, second.output);
    assert.match(second.output, /already running/);
    assert.equal((await statusWhenReady(dir)).pid, initial.pid);
    phase = 'prepared UI upgrade';
    const updated = await invoke(dir, ['--local-ui=true']).ended;
    assert.equal(updated.code, 0, updated.output);
    assert.match(updated.output, /server upgraded/);
    const next = await statusWhenReady(dir);
    assert.notEqual(next.pid, initial.pid);
    assert.equal(next.port, initial.port);
    assert.equal(next.localUi, true);
    assert.equal((await fetch(`http://127.0.0.1:${next.port}/`)).status, 200);
    assert.equal(
      JSON.parse(await readFile(path.join(dir, 'runtime/server.json'), 'utf8'))
        .hostPid,
      first.child.pid
    );
    phase = 'control rejection and public listener';
    await assert.rejects(
      requestServerControl(dir, { operation: 'arbitrary-execution' }),
      /unknown/
    );
    assert.equal(
      (await fetch(`http://127.0.0.1:${next.port}/api/health`)).status,
      200
    );
  } catch (error) {
    // Report at file completion: the spec reporter otherwise delays the
    // assertion stack until suite completion, which a job deadline can cut off.
    console.error(
      `[rolling-cli] ${phase} after ${Math.round(globalThis.performance.now() - started)} ms: ${error.stack}`
    );
    console.error(first.output().slice(-8192));
    throw error;
  } finally {
    first.child.kill('SIGTERM');
    await first.ended;
    await rm(dir, { recursive: true, force: true });
  }
});

test(
  'rolling serve replaces and clears file defaults without saving owner choices',
  { timeout: 30000 },
  async () =>
    automationDefaultsFixture(async (f) => {
      const dir = path.join(f.cwd, 'store');
      await f.put(
        'local',
        { vk: { online: { everyMinutes: 5 } } },
        {
          theme: 'dark',
          skin: 'signal',
          language: 'en',
          backupIntervalHours: 0,
          backupKeep: 7,
          recoveryFormats: 'text',
        }
      );
      const config = `--app-config=${f.file('local')}`;
      // The first rolling test covers a cold start. Prepare this independent
      // store before probing the configured CLI so copy time stays in setup.
      await stageServerRelease({ storeDir: dir });
      const first = invoke(dir, [config]);
      const started = globalThis.performance.now();
      let phase = 'configured host readiness';
      const settings = async () => {
        const { port } = await statusWhenReady(dir);
        return readWireResponse(
          await fetch(`http://127.0.0.1:${port}/api/vk/online`, {
            headers: { accept: LINO_TEXT },
          })
        );
      };
      const appearance = async (port) =>
        readWireResponse(
          await fetch(`http://127.0.0.1:${port}/api/ui/defaults`, {
            headers: { accept: LINO_TEXT },
          })
        );
      const recovery = async (port) =>
        readWireResponse(
          await fetch(`http://127.0.0.1:${port}/api/backups/settings`, {
            headers: { accept: LINO_TEXT },
          })
        );
      try {
        const initial = await statusWhenReady(dir);
        if (process.env.MS_LIFECYCLE_DEBUG === '1') {
          console.error(
            `[rolling-cli] configured host ready after ${Math.round(globalThis.performance.now() - started)} ms`
          );
        }
        assert.equal((await settings()).settings.everyMinutes, 5);
        assert.deepEqual(await appearance(initial.port), {
          theme: 'dark',
          skin: 'signal',
          language: 'en',
        });
        assert.deepEqual(await recovery(initial.port), {
          available: true,
          intervalHours: 0,
          keep: 7,
          formats: ['text'],
        });
        phase = 'reuse with unchanged configuration';
        const repeated = await invoke(dir, [config]).ended;
        assert.equal(repeated.code, 0, repeated.output);
        assert.match(repeated.output, /already running/);
        assert.equal((await statusWhenReady(dir)).pid, initial.pid);
        const owner = {
          intervalHours: 4,
          keep: 9,
          formats: ['text', 'binary'],
        };
        const stored = await fetch(
          `http://127.0.0.1:${initial.port}/api/backups/settings`,
          {
            method: 'POST',
            headers: { 'content-type': LINO_TEXT, accept: LINO_TEXT },
            body: encodeWire(owner),
          }
        );
        assert.equal(stored.status, 200);
        assert.equal((await readWireResponse(stored)).ok, true);
        await f.put(
          'local',
          { vk: { online: { everyMinutes: 2 } } },
          {
            theme: 'light',
            language: 'ru',
            backupIntervalHours: 6,
            recoveryFormats: 'binary',
          }
        );
        phase = 'replacement with changed configuration';
        const changed = await invoke(dir, [config]).ended;
        assert.equal(changed.code, 0, changed.output);
        assert.match(changed.output, /server upgraded/);
        assert.equal((await settings()).settings.everyMinutes, 2);
        assert.deepEqual(await appearance(initial.port), {
          theme: 'light',
          language: 'ru',
        });
        assert.deepEqual(await recovery(initial.port), {
          available: true,
          intervalHours: 6,
          keep: 9,
          formats: ['binary'],
        });
        phase = 'replacement after removing defaults';
        await f.put('local', {});
        const removed = await invoke(dir, [config]).ended;
        assert.equal(removed.code, 0, removed.output);
        assert.match(removed.output, /server upgraded/);
        assert.equal((await settings()).settings.everyMinutes, 14);
        assert.equal((await settings()).settings.enabled, false);
        assert.deepEqual(await appearance(initial.port), {});
        assert.deepEqual(await recovery(initial.port), {
          available: true,
          ...owner,
        });
        const next = await statusWhenReady(dir);
        assert.equal(next.port, initial.port);
        assert.equal(
          JSON.parse(await readFile(path.join(dir, 'runtime/server.json')))
            .hostPid,
          first.child.pid
        );
      } catch (error) {
        console.error(
          `[rolling-cli] ${phase} after ${Math.round(globalThis.performance.now() - started)} ms: ${error.stack}\n${first.output().slice(-8192)}`
        );
        throw error;
      } finally {
        first.child.kill('SIGTERM');
        await first.ended;
      }
    })
);

test(
  'rolling serve clears a removed vacancy archive even when the host inherited it',
  { timeout: 30000 },
  async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'ms-roll-cache-'));
    const dir = path.join(root, 'store');
    const archive = path.join(root, 'archive');
    const configuration = path.join(root, 'workspace.lenv');
    const flags = [`--configuration=${configuration}`];
    let first;
    const stored = async (port) =>
      readWireResponse(
        await fetch(`http://127.0.0.1:${port}/api/vacancies/stored`, {
          headers: { accept: LINO_TEXT },
        })
      );
    try {
      await mkdir(archive);
      await writeFile(configuration, '');
      await writeFile(
        path.join(archive, '123.lino'),
        legacyNotation(legacyVacancy())
      );
      // The independent cold-start test already verifies release preparation.
      await stageServerRelease({ storeDir: dir });
      first = invoke(dir, flags, { VACANCY_CACHE_DIR: archive });
      const initial = await statusWhenReady(dir);
      const original = await stored(initial.port);
      assert.equal(original.entries.length, 1);
      const repeated = await invoke(dir, flags, { VACANCY_CACHE_DIR: archive })
        .ended;
      assert.equal(repeated.code, 0, repeated.output);
      assert.match(repeated.output, /already running/);
      const removed = await invoke(dir, flags, { VACANCY_CACHE_DIR: undefined })
        .ended;
      assert.equal(removed.code, 0, removed.output);
      assert.match(removed.output, /server upgraded/);
      const next = await statusWhenReady(dir);
      assert.equal(next.port, initial.port);
      assert.notEqual(next.pid, initial.pid);
      assert.deepEqual((await stored(next.port)).entries, []);
      const restored = await invoke(dir, flags, { VACANCY_CACHE_DIR: archive })
        .ended;
      assert.equal(restored.code, 0, restored.output);
      assert.match(restored.output, /server upgraded/);
      assert.deepEqual((await stored(initial.port)).entries, original.entries);
    } finally {
      if (first) {
        first.child.kill('SIGTERM');
        await first.ended;
      }
      await rm(root, { force: true, recursive: true });
    }
  }
);

test('prepared release snapshots reject changed worker code', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'ms-release-'));
  try {
    const release = await stageServerRelease({ storeDir: dir });
    assert.deepEqual(await stageServerRelease({ storeDir: dir }), release);
    await appendFile(release.entry, '\n// tampered fixture\n');
    await assert.rejects(verifyRelease(dir, release), /changed/);
    await assert.rejects(
      verifyRelease(dir, { ...release, entry: cli }),
      /entry/
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

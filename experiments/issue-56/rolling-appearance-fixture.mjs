import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { statusWhenReady } from '../../js/tests/helpers/rolling-cli-readiness.mjs';
import { automationDefaultsFixture } from './automation-defaults-fixture.mjs';

const entry = fileURLToPath(
  new URL('../../js/bin/meta-sovereign.js', import.meta.url)
);

await automationDefaultsFixture(async (fixture) => {
  const store = path.join(fixture.cwd, 'store');
  const flags = [
    'serve',
    `--app-config=${fixture.file('local')}`,
    `--store=${store}`,
    '--port=0',
    '--tls=false',
    '--local-ui=true',
    '--trust=false',
    '--open=false',
    '--quiet-logs',
  ];
  await fixture.put(
    'local',
    {},
    { theme: 'dark', skin: 'signal', language: 'en' }
  );
  const host = spawn(process.execPath, [entry, ...flags], { stdio: 'inherit' });
  const hostExit = once(host, 'exit');
  try {
    const initial = await statusWhenReady(store);
    await fixture.put(
      'local',
      {},
      { theme: 'light', skin: 'telegram', language: 'hi' }
    );
    const changed = spawn(
      process.execPath,
      [entry, ...flags, '--verbose=false'],
      { stdio: 'inherit' }
    );
    const [code] = await once(changed, 'exit');
    assert.equal(code, 0);
    const active = await statusWhenReady(store);
    assert.equal(active.port, initial.port);
    assert.notEqual(active.pid, initial.pid);
    console.log(`http://127.0.0.1:${active.port}/#settings`);
    console.log('Press Enter to close the fixture.');
    await once(process.stdin, 'data');
    process.stdin.pause();
  } finally {
    host.kill('SIGTERM');
    await hostExit;
  }
});

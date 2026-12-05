#!/usr/bin/env node

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnCommandSync } from './command-process.mjs';

const [platform, action = 'open'] = process.argv.slice(2);
const valid = new Set(['ios', 'android']);
const actions = new Set(['open', 'sync']);
const pkg = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8')
);
const cliPackage = `@capacitor/cli@${pkg.peerDependencies['@capacitor/cli']}`;
const lockedCli = new URL(
  '../mobile-build/node_modules/@capacitor/cli/bin/capacitor',
  import.meta.url
);
if (platform !== 'sync' && (!valid.has(platform) || !actions.has(action))) {
  console.error(
    'usage: node js/scripts/mobile-platform.mjs <ios|android> [open|sync]\n       node js/scripts/mobile-platform.mjs sync'
  );
  process.exit(1);
}

const run = (args) => {
  const [command, ...argv] = existsSync(lockedCli)
    ? [process.execPath, fileURLToPath(lockedCli), ...args]
    : ['npm', 'exec', '--yes', '--package', cliPackage, '--', 'cap', ...args];
  const result = spawnCommandSync(command, argv, {
    env: { ...process.env, CAP_TELEMETRY_DISABLED: '1' },
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
};

if (platform === 'sync') {
  run(['sync']);
  process.exit(0);
}

if (!existsSync(platform)) {
  run(['add', platform]);
}
run(['sync', platform]);
if (action === 'open') {
  run(['open', platform]);
}

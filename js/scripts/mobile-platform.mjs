#!/usr/bin/env node

import { existsSync, readFileSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { installAndroidNearbyServers } from './android-nearby-servers.mjs';
import { spawnCommandSync } from './command-process.mjs';
import { installIosNearbyServers } from './ios-nearby-servers.mjs';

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
const configureIos = async () => {
  const appPath = 'ios/App/App/App.swift';
  if (existsSync(appPath)) {
    const app = await readFile(appPath, 'utf8');
    // Keep the web app header below the system status bar and camera cutout.
    const insetApp = app.replace(
      /^([ \t]*CapacitorView\(\)[ \t]*\r?\n[ \t]*\.ignoresSafeArea)\(\)([ \t]*)(?=\r?$)/m,
      '$1(edges: .bottom)$2'
    );
    if (insetApp !== app) {
      await writeFile(appPath, insetApp);
    }
  }
  if (!(await installIosNearbyServers('ios'))) {
    console.warn(
      'Nearby server search requires the Capacitor 9 SwiftUI template or a custom native bridge registration.'
    );
  }
};

const configureAndroid = async () => {
  const { appId } = JSON.parse(readFileSync('capacitor.config.json', 'utf8'));
  if (!(await installAndroidNearbyServers('android', appId))) {
    console.warn(
      'Nearby server search requires the Capacitor Java activity template or a custom native bridge registration.'
    );
  }
};

if (platform === 'sync') {
  run(['sync']);
  if (existsSync('ios')) {
    await configureIos();
  }
  if (existsSync('android')) {
    await configureAndroid();
  }
  process.exit(0);
}

if (!existsSync(platform)) {
  run(['add', platform]);
}
run(['sync', platform]);
if (platform === 'ios') {
  await configureIos();
} else {
  await configureAndroid();
}
if (action === 'open') {
  run(['open', platform]);
}

#!/usr/bin/env bash
# Verify the staged desktop tools without downloading desktop runtimes or running installers.
set -euo pipefail

registry_modules=$(cd "${1:?Pass the staged npm node_modules}" && pwd)
nsis_bundle=$(cd "${2:?Pass the extracted NSIS fixture}" && pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

cp -al js desktop "$fixture"
cp package.json package-lock.json "$fixture"
mkdir -p "$fixture/experiments/issue-56" "$fixture/.github/workflows"
cp experiments/issue-56/windows-nsis-toolset.mjs "$fixture/experiments/issue-56/"
cp .github/workflows/desktop-release.yml "$fixture/.github/workflows/"
ln -s "$registry_modules" "$fixture/node_modules"

cd "$fixture"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const app = JSON.parse(readFileSync('package.json', 'utf8'));
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
for (const name of ['electron-builder', 'app-builder-lib', 'glob']) {
  const path = `node_modules/${name}`;
  const installed = JSON.parse(readFileSync(`${path}/package.json`, 'utf8'));
  assert.equal(installed.version, lock.packages[path].version);
  console.log(name, installed.version);
}
const version = require('electron/package.json').version;
assert.equal(`^${version}`, app.peerDependencies.electron);
assert.equal(require('./desktop/electron-builder.config.cjs').electronVersion, version);
console.log('electron', version);
assert.equal(typeof require('glob').glob, 'function');
JS

export NO_COLOR=1
node --max-old-space-size=384 --test --test-concurrency=1 \
  js/tests/desktop-packaging.test.js js/tests/command-process.test.js \
  js/tests/desktop-nsis-toolset.test.js js/tests/desktop-updater-compatibility.test.js
node experiments/issue-56/windows-nsis-toolset.mjs "$nsis_bundle"

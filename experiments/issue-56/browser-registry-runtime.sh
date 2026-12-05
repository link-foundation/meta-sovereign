#!/usr/bin/env bash
# Use an isolated npm installation of the browser and release packages.
set -euo pipefail

registry_modules=${1:?Pass an isolated node_modules directory}
registry_modules=$(cd "$registry_modules" && pwd)
source_root=$(pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

cp -al js "$fixture/js"
cp package.json package-lock.json "$fixture"
mkdir -p "$fixture/node_modules" "$fixture/experiments/issue-54" "$fixture/experiments/issue-56"
cp experiments/issue-54/rehearse-github-release.mjs "$fixture/experiments/issue-54/"
cp experiments/issue-56/{search-retention-native.mjs,browser-preparation-installer.cjs} "$fixture/experiments/issue-56/"
for installed in "$registry_modules"/* "$source_root"/node_modules/*; do
  name=${installed##*/}
  if [[ ! -e "$fixture/node_modules/$name" ]]; then
    ln -s "$installed" "$fixture/node_modules/$name"
  fi
done

cd "$fixture"
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
for (const name of ['axe-core', 'browser-commander', 'command-stream', 'playwright', 'playwright-core']) {
  const key = `node_modules/${name}`;
  const manifest = JSON.parse(readFileSync(`${key}/package.json`, 'utf8'));
  assert.equal(manifest.version, lock.packages[key].version);
  console.log(name, manifest.version);
}
console.log('Pinned executable:', chromium.executablePath());
JS

export NO_COLOR=1
node --max-old-space-size=384 --test --test-concurrency=1 --test-timeout=50000 \
  js/tests/browser-policy{,-launch}.test.js js/tests/browser-preparation{,-owners}.test.js \
  js/tests/ci-{helpers,github-release,release-format,release-tree}.test.js
node --max-old-space-size=384 experiments/issue-56/search-retention-native.mjs --owner-draft-at-cleanup
node --max-old-space-size=384 experiments/issue-56/search-retention-native.mjs --collect
node --max-old-space-size=384 --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({
  executablePath: chromium.executablePath(),
  args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'],
});
try {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort('blockedbyclient'));
  await page.setContent('<!doctype html><html lang="en"><title>Fixture</title><main><input></main></html>');
  await page.evaluate(await readFile('node_modules/axe-core/axe.min.js', 'utf8'));
  const inspect = () => page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] });
    return result.violations.map(({ id }) => id);
  });
  assert((await inspect()).includes('label'));
  await page.locator('input').evaluate(input => input.setAttribute('aria-label', 'Fixture search'));
  assert(!(await inspect()).includes('label'));
  console.log('axe-core flags an unnamed input and clears the finding after labeling');
} finally {
  await browser.close();
}
JS

#!/usr/bin/env bash
# Check the candidate release and lint tools in a disposable Git repository.
set -euo pipefail

registry_modules=$(cd "${1:?Pass the staged npm node_modules}" && pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

cp package.json package-lock.json .secretlintrc.json .prettierrc "$fixture"
mkdir -p "$fixture"/js/{scripts,tests} "$fixture/.changeset"
cp js/scripts/command-process.mjs "$fixture/js/scripts/"
cp js/tests/command-process.test.js "$fixture/js/tests/"
cp js/eslint.config.js "$fixture/js/"
cp .changeset/config.json "$fixture/.changeset/"
ln -s "$registry_modules" "$fixture/node_modules"

cd "$fixture"
export PATH="$fixture/node_modules/.bin:$PATH"
export NO_COLOR=1
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
for (const name of ['@changesets/cli', '@changesets/config', 'cross-spawn', 'eslint', 'eslint-config-prettier', 'lint-staged', 'prettier', 'secretlint']) {
  const path = `node_modules/${name}`;
  const installed = JSON.parse(readFileSync(`${path}/package.json`, 'utf8'));
  assert.equal(installed.version, lock.packages[path].version);
  console.log(name, installed.version);
}
JS

node --test --test-concurrency=1 js/tests/command-process.test.js
eslint --config js/eslint.config.js --max-warnings=0 js/scripts/command-process.mjs js/tests/command-process.test.js
prettier --check package.json .changeset/config.json
secretlint js/scripts/command-process.mjs

git init --quiet -b main
git add package.json .changeset/config.json
git -c user.name=Fixture -c user.email=fixture@example.invalid commit --quiet -m initial
printf -- '---\n"meta-sovereign": patch\n---\n\nFixture release summary.\n' > .changeset/rehearsal.md
printf '# Rehearsal\n\n-   format this\n' > README.md
git add .changeset/rehearsal.md README.md
lint-staged --concurrent false --no-stash
git show :README.md | diff -u <(printf '# Rehearsal\n\n- format this\n') -
git -c user.name=Fixture -c user.email=fixture@example.invalid commit --quiet -m rehearse
changeset status --since=HEAD^ --output=changeset-plan.json
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const plan = JSON.parse(readFileSync('changeset-plan.json', 'utf8'));
assert.deepEqual(plan.releases.map(({ name, type }) => [name, type]), [['meta-sovereign', 'patch']]);
console.log('Changesets reports one patch and lint-staged formats the staged file.');
JS

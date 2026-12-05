#!/usr/bin/env bash
# Exercise a registry-pinned Teleproto candidate without changing local dependencies.
set -euo pipefail

teleproto_archive=$(realpath "${1:?Pass the Teleproto npm tarball}")
source_root=$(pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

node --input-type=module - "$teleproto_archive" <<'JS'
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const integrity = createHash('sha512').update(readFileSync(process.argv[2])).digest('base64');
assert.equal(`sha512-${integrity}`, lock.packages['node_modules/teleproto'].integrity);
JS

cp -al js "$fixture/js"
cp package.json package-lock.json deno.json bunfig.toml "$fixture"
mkdir -p "$fixture/node_modules/teleproto/node_modules"
tar -xf "$teleproto_archive" --strip-components=1 -C "$fixture/node_modules/teleproto"
for installed in "$source_root"/node_modules/*; do
  name=${installed##*/}
  if [[ $name != teleproto ]]; then
    ln -s "$installed" "$fixture/node_modules/$name"
  fi
done
ln -s "$source_root/node_modules/teleproto/node_modules/mime" "$fixture/node_modules/teleproto/node_modules/mime"

cd "$fixture"
export NO_COLOR=1
tests=(
  js/tests/telegram-{layer,storage-loading,account,actions,chat-users}.test.js
  js/tests/{follow-telegram-backlink-sdk,rich-messages}.test.js
)
node --max-old-space-size=384 --test --test-concurrency=1 --test-timeout=20000 "${tests[@]}"
deno test --allow-all --no-lock "${tests[@]}"
bun test "${tests[@]}"

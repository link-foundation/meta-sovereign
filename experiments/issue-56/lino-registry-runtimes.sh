#!/usr/bin/env bash
# Exercise the exact staged registry packages without editing local node_modules.
set -euo pipefail

registry_modules=${1:?Pass the directory containing the unpacked registry packages}
registry_modules=$(cd "$registry_modules" && pwd)
source_root=$(pwd)
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

cp -al js "$fixture/js"
mkdir -p "$fixture/experiments/issue-56"
cp experiments/issue-56/vacancy-{corpus-fixture,fixture}.mjs "$fixture/experiments/issue-56"
cp package.json package-lock.json deno.json bunfig.toml "$fixture"
mkdir "$fixture/node_modules"
for installed in node_modules/*; do
  name=${installed##*/}
  case "$name" in
    links-notation | lino-objects-codec | pdfjs-serverless)
      cp -a "$registry_modules/$name" "$fixture/node_modules/$name"
      ;;
    lino-rest-api)
      cp -a "$installed" "$fixture/node_modules/$name"
      ;;
    *) ln -s "$source_root/$installed" "$fixture/node_modules/$name" ;;
  esac
done

cd "$fixture"
for module in links-notation lino-objects-codec lino-rest-api pdfjs-serverless; do
  node -e '
    const expected = require("./package-lock.json").packages["node_modules/" + process.argv[1]].version;
    const installed = require("./node_modules/" + process.argv[1] + "/package.json").version;
    require("node:assert/strict").equal(installed, expected);
    console.log(process.argv[1], installed);
  ' "$module"
done

export NO_COLOR=1
tests=(
  js/tests/lino-transport.test.js
  js/tests/lino-binary-layout.test.js
  js/tests/lino-http.test.js
  js/tests/backup-recovery.test.js
)
node --max-old-space-size=384 --test --test-concurrency=1 "${tests[@]}"
deno test --allow-all --no-lock "${tests[@]}"
bun test "${tests[@]}"

if [[ ${LINO_REGISTRY_TEST_PRIVATE_RUNNER:-} = 1 ]]; then
  cp "$source_root/experiments/issue-56/runner-node-local.mjs" experiments/issue-56/
  node experiments/issue-56/runner-node-local.mjs
fi

if [[ -n ${LINO_REGISTRY_WEB_BUNDLE_DESTINATION:-} ]]; then
  rm js/src/web/app.min.js
  node js/scripts/build-web.mjs
  cp js/src/web/app.min.js "$LINO_REGISTRY_WEB_BUNDLE_DESTINATION"
fi

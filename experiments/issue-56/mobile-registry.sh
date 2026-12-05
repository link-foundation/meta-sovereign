#!/usr/bin/env bash
# Generate and sync both native projects without building them or using signing keys.
set -euo pipefail

mobile_modules=$(cd "${1:?Pass the staged Capacitor node_modules}" && pwd)
tool_modules=$(cd "${2:?Pass the staged desktop and command node_modules}" && pwd)
source_modules=$PWD/node_modules
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT

cp -al js desktop "$fixture"
cp package.json capacitor.config.json "$fixture"
mkdir -p "$fixture/node_modules"
ln -s "$mobile_modules/@capacitor" "$mobile_modules/.bin" "$fixture/node_modules/"
for name in cross-spawn command-stream test-anywhere electron; do
  ln -s "$tool_modules/$name" "$fixture/node_modules/"
done
for installed in "$source_modules"/*; do
  name=${installed##*/}
  if [[ ! -e "$fixture/node_modules/$name" ]]; then
    ln -s "$installed" "$fixture/node_modules/$name"
  fi
done

cd "$fixture"
for platform in android cli core ios; do
  node -e 'const p=require("./node_modules/@capacitor/"+process.argv[1]+"/package.json"); if (p.version !== "9.1.0") process.exit(1); console.log(p.name, p.version);' "$platform"
done
node --test --test-concurrency=1 js/tests/mobile-cli.test.js js/tests/mobile-electron-packaging.test.js
node js/scripts/build-mobile.mjs
ln -s "$mobile_modules" js/mobile-build/node_modules
for platform in android ios; do
  npm_config_offline=true node js/scripts/mobile-platform.mjs "$platform" sync
done
for dest in android/app/src/main/assets/public ios/App/App/public; do
  cmp mobile/www/index.html "$dest/index.html"
  cmp mobile/www/app.min.js "$dest/app.min.js"
done
grep -q 'compileSdkVersion = 37' android/variables.gradle
grep -q 'minSdkVersion = 26' android/variables.gradle
grep -q '.iOS(.v16)' ios/App/CapApp-SPM/Package.swift
printf '%s\n' 'Both native projects contain the same web assets and expected platform targets.'

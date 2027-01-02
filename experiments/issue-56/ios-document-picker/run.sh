#!/usr/bin/env bash
set -euo pipefail

simulator=${1:?Disposable iPhone simulator identifier}
bundle_id=${2:?App bundle identifier}
project_directory=${3:?Generated Capacitor project directory}
build_directory=${4:?Xcode derived data directory}
results=${5:?XCTest result bundle path}
fixture=$(cd "$(dirname "$0")" && pwd)
app="$project_directory/App"
project="$project_directory/App.xcodeproj"
scheme="$project/xcshareddata/xcschemes/DeviceFilesSmoke.xcscheme"
test_source="$project_directory/DeviceFilesSmoke.swift"
plist="$app/Info.plist"
index="$app/public/index.html"
[[ ! -e $scheme && ! -e $test_source && ! -e $results ]]
backup=$(mktemp -d)
cp -p "$plist" "$index" "$project/project.pbxproj" "$backup/"
cleanup() {
  cp -p "$backup/Info.plist" "$plist"
  cp -p "$backup/index.html" "$index"
  touch "$app/public"
  cp -p "$backup/project.pbxproj" "$project/project.pbxproj"
  rm -f "$scheme" "$test_source"
  rm -r "$backup"
}
trap cleanup EXIT

# Expose the test app's Documents folder so Files enables On My iPhone.
plutil -replace CFBundleDisplayName -string 'Meta Sovereign' "$plist"
plutil -insert UIFileSharingEnabled -bool YES "$plist"
plutil -insert LSSupportsOpeningDocumentsInPlace -bool YES "$plist"
cp "$fixture/index.html" "$index"
# Xcode tracks the public directory as one folder resource.
touch "$app/public"
ruby "$fixture/prepare.rb" "$project_directory"

test_status=0
xcodebuild -project "$project" -scheme DeviceFilesSmoke \
  -destination "id=$simulator" -derivedDataPath "$build_directory" \
  -resultBundlePath "$results" -parallel-testing-enabled NO -testLanguage en \
  CODE_SIGNING_ALLOWED=NO test || test_status=$?

if installed=$(xcrun simctl get_app_container "$simulator" "$bundle_id" app) &&
  cmp -s "$fixture/index.html" "$installed/public/index.html"; then
  echo 'iOS simulator installed the expected picker fixture HTML'
  fixture_status=0
else
  echo 'iOS simulator did not install the expected picker fixture HTML' >&2
  fixture_status=1
fi
if (( test_status != 0 )); then
  xcrun simctl spawn "$simulator" log show --last 5m --style compact \
    --predicate 'process == "App" OR subsystem BEGINSWITH "com.apple.WebKit"' \
    | tail -n 80 || true
fi

# Check the saved file even when the import picker fails to reopen it.
printf '\000\001\002\012\015\101\200\376\377' > "$backup/expected"
save_status=1
if container=$(xcrun simctl get_app_container "$simulator" "$bundle_id" data); then
  # Resolve the local provider on this disposable simulator only. The
  # simulator assigns a fresh UUID to each shared app group. Never match
  # a WebKit upload, the plugin's staging file or an app Documents copy.
  groups="${container%/Data/Application/*}/Shared/AppGroup"
  shopt -s nullglob
  saved=("$groups"/*/"File Provider Storage/ios-picker-check.ms-attachment")
  if (( ${#saved[@]} == 1 )) && cmp "$backup/expected" "${saved[0]}"; then
    echo "iOS native document picker saved the expected 9 bytes"
    save_status=0
  else
    echo "iOS export did not match the expected file in On My iPhone" >&2
    find "$groups" -name 'ios-picker-check*' -print >&2 || true
  fi
fi
if (( test_status != 0 )); then
  exit "$test_status"
fi
if (( fixture_status != 0 || save_status != 0 )); then
  exit 1
fi
echo "iOS native document picker reopened the export with the expected 9 bytes"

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

# Expose the test app's Documents folder as a local Files destination.
plutil -replace CFBundleDisplayName -string 'Meta Sovereign' "$plist"
plutil -insert UIFileSharingEnabled -bool YES "$plist"
plutil -insert LSSupportsOpeningDocumentsInPlace -bool YES "$plist"
cp "$fixture/index.html" "$index"
# Xcode tracks the public directory as one folder resource.
touch "$app/public"
ruby "$fixture/prepare.rb" "$project_directory"

xcodebuild -project "$project" -scheme DeviceFilesSmoke \
  -destination "id=$simulator" -derivedDataPath "$build_directory" \
  -resultBundlePath "$results" -parallel-testing-enabled NO -testLanguage en \
  CODE_SIGNING_ALLOWED=NO test

container=$(xcrun simctl get_app_container "$simulator" "$bundle_id" data)
printf '\000\001\002\012\015\101\200\376\377' > "$backup/expected"
cmp "$backup/expected" "$container/Documents/ios-picker-check.ms-attachment"
echo "iOS native document picker saved and returned the expected 9 bytes"

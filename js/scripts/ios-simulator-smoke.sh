#!/usr/bin/env bash
set -euo pipefail

app=${1:?Path to the built simulator app}
screenshot=${2:?Path for the simulator screenshot}
bundle_id=$(plutil -extract CFBundleIdentifier raw -o - "$app/Info.plist")
simulator=$(xcrun simctl list devices available --json | jq -er '
  [.devices | to_entries[]
    | {version: (.key | capture("^com[.]apple[.]CoreSimulator[.]SimRuntime[.]iOS-(?<version>[0-9]+(?:-[0-9]+)*)(?:-[A-Za-z][A-Za-z0-9-]*)?$").version
                       | split("-") | map(tonumber)),
       phones: [.value[] | select(.isAvailable and (.name | startswith("iPhone")))]}
    | select(.phones | length > 0)]
  | sort_by(.version) | last | .phones[0].udid // error("No available iPhone simulator")
')

trap 'xcrun simctl shutdown "$simulator" >/dev/null 2>&1 || true' EXIT
xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$app"
launch=$(xcrun simctl launch "$simulator" "$bundle_id")
echo "$launch"
pid=${launch##*: }
[[ $launch == "$bundle_id: $pid" && $pid =~ ^[1-9][0-9]*$ ]]

# Leave time for the native app to load its bundled web assets.
sleep 2
kill -0 "$pid"
xcrun simctl io "$simulator" screenshot "$screenshot"
test -s "$screenshot"
kill -0 "$pid"

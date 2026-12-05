#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 && $# -ne 5 ]]; then
  echo "Usage: $0 APP SCREENSHOT [PROJECT_DIRECTORY DERIVED_DATA TEST_RESULTS]" >&2
  exit 2
fi
app=${1:?Path to the built simulator app}
screenshot=${2:?Path for the simulator screenshot}
bundle_id=$(plutil -extract CFBundleIdentifier raw -o - "$app/Info.plist")
jq -e '.server.iosScheme == "capacitor" and ((.server.hostname // "localhost") == "localhost")' \
  "$app/capacitor.config.json" >/dev/null
selection=$(xcrun simctl list devices available --json | jq -er '
  [.devices | to_entries[]
    | {runtime: .key,
       version: (.key | capture("^com[.]apple[.]CoreSimulator[.]SimRuntime[.]iOS-(?<version>[0-9]+(?:-[0-9]+)*)(?:-[A-Za-z][A-Za-z0-9-]*)?$").version
                       | split("-") | map(tonumber)),
       phones: [.value[] | select(.isAvailable and (.name | startswith("iPhone"))
                                   and ((.deviceTypeIdentifier // "") | length > 0))]}
    | select(.phones | length > 0)]
  | sort_by(.version)
  | (map(select(.runtime | test("^com[.]apple[.]CoreSimulator[.]SimRuntime[.]iOS-[0-9]+(-[0-9]+)*$"))
         | .phones |= map(select(.name | test("^iPhone [0-9]+$")))
         | select(.phones | length > 0)) | last)
      // last // error("No available iPhone simulator")
  | [.phones[0].deviceTypeIdentifier, .runtime] | @tsv
')
IFS=$'\t' read -r device_type runtime <<<"$selection"

# Prefer a standard iPhone on a general iOS runtime, when available.
printf 'Creating simulator with %s on %s\n' "$device_type" "$runtime"
simulator=$(xcrun simctl create "Meta Sovereign Smoke $$" "$device_type" "$runtime")
cleanup() {
  xcrun simctl shutdown "$simulator" >/dev/null 2>&1 || true
  xcrun simctl delete "$simulator"
}
trap cleanup EXIT
xcrun simctl bootstatus "$simulator" -b
xcrun simctl install "$simulator" "$app"
launch=$(xcrun simctl launch "$simulator" "$bundle_id")
echo "$launch"
pid=${launch##*: }
[[ $launch == "$bundle_id: $pid" && $pid =~ ^[1-9][0-9]*$ ]]

# Leave time for the native app to load its bundled web assets.
sleep 2
kill -0 "$pid"
if capture=$(xcrun simctl io "$simulator" screenshot "$screenshot" 2>&1); then
  printf '%s\n' "$capture"
else
  status=$?
  printf '%s\n' "$capture" >&2
  # Multi-display iPhones list the primary screen alongside secondary screens.
  primary=$(sed -nE 's/^[[:space:]]+--display=([0-9]+)[[:space:]]+.+[[:space:]]+\(primary\)[[:space:]]+[0-9]+x[0-9]+[[:space:]]*$/\1/p' <<<"$capture")
  if [[ $capture != *'Specify one with --display:'* || ! $primary =~ ^[0-9]+$ ]]; then
    exit "$status"
  fi
  xcrun simctl io "$simulator" screenshot "--display=$primary" "$screenshot"
fi
test -s "$screenshot"
kill -0 "$pid"

if [[ $# -eq 5 ]]; then
  # Install the fixture into a fresh app container on this disposable simulator.
  xcrun simctl uninstall "$simulator" "$bundle_id"
  bash "$(dirname "$0")/../../experiments/issue-56/ios-document-picker/run.sh" \
    "$simulator" "$bundle_id" "$3" "$4" "$5"
fi

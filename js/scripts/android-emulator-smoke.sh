#!/usr/bin/env bash
set -euo pipefail

apk=${1:?Path to the built debug APK}
screenshot=${2:?Path for the emulator screenshot}
package=$(jq -er '.appId' mobile/www/meta-sovereign-mobile.json)
emulator=${ANDROID_SERIAL:?Serial of the owned Android emulator}
[[ $emulator =~ ^emulator-[0-9]+$ ]]

adb -s "$emulator" install "$apk"
launcher_intent=(-a android.intent.action.MAIN -c android.intent.category.LAUNCHER)
if ! component=$(adb -s "$emulator" shell cmd package resolve-activity --components \
  --user current "${launcher_intent[@]}" -p "$package" 2>&1) ||
  [[ $component != "$package/"* || ! ${component#*/} =~ ^[.a-zA-Z0-9_]+$ ]]; then
  printf 'Could not resolve the launcher activity for %s: %s\n' "$package" "$component" >&2
  exit 1
fi
if ! launch=$(adb -s "$emulator" shell am start -W --user current \
  "${launcher_intent[@]}" -n "$component" 2>&1); then
  printf 'Android activity launch failed for %s: %s\n' "$component" "$launch" >&2
  exit 1
fi
echo "$launch"
grep -qE '^Status: ok[[:space:]]*$' <<<"$launch"

# Leave time for the native app to load its bundled web assets.
sleep 2
if ! pid=$(adb -s "$emulator" shell pidof "$package") || [[ ! $pid =~ ^[1-9][0-9]*$ ]]; then
  printf 'Android app %s is no longer running after launch.\n' "$package" >&2
  exit 1
fi
adb -s "$emulator" exec-out screencap -p >"$screenshot"
test -s "$screenshot"
[[ $(adb -s "$emulator" shell pidof "$package") == "$pid" ]]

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

if ! pid=$(adb -s "$emulator" shell pidof "$package") || [[ ! $pid =~ ^[1-9][0-9]*$ ]]; then
  printf 'Android app %s is no longer running after launch.\n' "$package" >&2
  exit 1
fi
port=$(adb -s "$emulator" forward tcp:0 "localabstract:webview_devtools_remote_$pid")
[[ $port =~ ^[1-9][0-9]{0,4}$ ]]
trap 'adb -s "$emulator" forward --remove "tcp:$port" >/dev/null' EXIT
if ! node "$(dirname "$0")/android-webview-ready.mjs" "$port" "${screenshot%.png}-document-picker.png"; then
  adb -s "$emulator" logcat -d --pid "$pid" -t 150 'Capacitor/Console:W' 'chromium:W' '*:S' >&2 || true
  exit 1
fi
adb -s "$emulator" exec-out screencap -p >"$screenshot"
test -s "$screenshot"
[[ $(adb -s "$emulator" shell pidof "$package") == "$pid" ]]

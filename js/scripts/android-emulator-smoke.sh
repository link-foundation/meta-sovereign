#!/usr/bin/env bash
set -euo pipefail

apk=${1:?Path to the built debug APK}
screenshot=${2:?Path for the emulator screenshot}
package=$(jq -er '.appId' mobile/www/meta-sovereign-mobile.json)
emulator=${ANDROID_SERIAL:?Serial of the owned Android emulator}
[[ $emulator =~ ^emulator-[0-9]+$ ]]

adb -s "$emulator" install "$apk"
launch=$(adb -s "$emulator" shell am start -W \
  -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p "$package")
echo "$launch"
grep -qE '^Status: ok[[:space:]]*$' <<<"$launch"

# Leave time for the native app to load its bundled web assets.
sleep 2
pid=$(adb -s "$emulator" shell pidof "$package")
[[ $pid =~ ^[1-9][0-9]*$ ]]
adb -s "$emulator" exec-out screencap -p >"$screenshot"
test -s "$screenshot"
[[ $(adb -s "$emulator" shell pidof "$package") == "$pid" ]]

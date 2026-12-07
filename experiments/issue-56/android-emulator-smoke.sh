#!/usr/bin/env bash
set -euo pipefail

repo_root=$(git rev-parse --show-toplevel)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

export PATH="$stage:$PATH"
export ANDROID_SERIAL=emulator-5554
export smoke_events="$stage/events"
export smoke_apk="$stage/Example App.apk"
export smoke_package=foundation.link.meta.sovereign
mkdir -p "$stage/mobile/www"
printf '{"appId":"%s"}\n' "$smoke_package" >"$stage/mobile/www/meta-sovereign-mobile.json"
touch "$smoke_apk"

cat >"$stage/adb" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ $1 == -s && $2 == emulator-5554 ]]
shift 2
printf '%s\n' "$*" >>"$smoke_events"
case $* in
  "install $smoke_apk") echo 'Success';;
  "shell cmd package resolve-activity --components --user current -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p $smoke_package")
    echo "${smoke_component:-$smoke_package/.MainActivity}"
    ;;
  "shell am start -W --user current -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $smoke_package/.MainActivity")
    if [[ ${smoke_status:-} == refused ]]; then
      echo 'Error: activity launch refused'
      exit 1
    fi
    printf 'Status: %s\n' "${smoke_status:-ok}"
    ;;
  "shell pidof $smoke_package") echo '4567';;
  'forward tcp:0 localabstract:webview_devtools_remote_4567') echo '48024';;
  'forward --remove tcp:48024') ;;
  "logcat -d --pid 4567 -t 150 Capacitor/Console:W chromium:W *:S")
    echo 'Capacitor/Console: app still has its static shell';;
  'exec-out screencap -p') echo preview;;
  *) exit 1;;
esac
STUB

cat >"$stage/node" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ ${1##*/} == android-webview-ready.mjs && $2 == 48024 ]]
printf 'wait for app in Android WebView on port %s\n' "$2" >>"$smoke_events"
[[ ${smoke_webview:-ready} == ready ]]
STUB

chmod +x "$stage/adb" "$stage/node"
cd "$stage"
smoke=("$repo_root/js/scripts/android-emulator-smoke.sh" "$smoke_apk")
bash "${smoke[@]}" "$stage/launch.png"
diff -u "$smoke_events" - <<EVENTS
install $smoke_apk
shell cmd package resolve-activity --components --user current -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p $smoke_package
shell am start -W --user current -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n $smoke_package/.MainActivity
shell pidof $smoke_package
forward tcp:0 localabstract:webview_devtools_remote_4567
wait for app in Android WebView on port 48024
exec-out screencap -p
shell pidof $smoke_package
forward --remove tcp:48024
EVENTS

: >"$smoke_events"
if smoke_webview=stuck bash "${smoke[@]}" "$stage/static.png" 2>"$stage/error"; then
  echo 'Expected a WebView stuck on the static shell to fail the smoke check' >&2
  exit 1
fi
rg -F 'Capacitor/Console: app still has its static shell' "$stage/error"
[[ $(tail -n 1 "$smoke_events") == 'forward --remove tcp:48024' && ! -e $stage/static.png ]]

: >"$smoke_events"
if smoke_status='timeout' bash "${smoke[@]}" "$stage/missing.png"; then
  echo 'Expected a timed-out activity start to fail the smoke check' >&2
  exit 1
fi
[[ ! -e $stage/missing.png ]]

: >"$smoke_events"
if smoke_component='No activity found' bash "${smoke[@]}" "$stage/unresolved.png" 2>"$stage/error"; then
  echo 'Expected an unresolved launcher activity to fail the smoke check' >&2
  exit 1
fi
rg -F 'No activity found' "$stage/error"
[[ $(wc -l <"$smoke_events") -eq 2 && ! -e $stage/unresolved.png ]]

: >"$smoke_events"
if smoke_status=refused bash "${smoke[@]}" "$stage/refused.png" 2>"$stage/error"; then
  echo 'Expected the failed activity launch to fail the smoke check' >&2
  exit 1
fi
rg -F 'Error: activity launch refused' "$stage/error"
[[ $(wc -l <"$smoke_events") -eq 3 && ! -e $stage/refused.png ]]

: >"$smoke_events"
if ANDROID_SERIAL=physical-device bash "${smoke[@]}" "$stage/unowned.png"; then
  echo 'Expected a physical-device serial to fail the smoke check' >&2
  exit 1
fi
[[ ! -s $smoke_events ]]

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
  "shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p $smoke_package")
    printf 'Status: %s\n' "${smoke_status:-ok}"
    ;;
  "shell pidof $smoke_package") echo '4567';;
  'exec-out screencap -p') echo preview;;
  *) exit 1;;
esac
STUB

chmod +x "$stage/adb"
cd "$stage"
smoke=("$repo_root/js/scripts/android-emulator-smoke.sh" "$smoke_apk")
bash "${smoke[@]}" "$stage/launch.png"
diff -u "$smoke_events" - <<EVENTS
install $smoke_apk
shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -p $smoke_package
shell pidof $smoke_package
exec-out screencap -p
shell pidof $smoke_package
EVENTS

: >"$smoke_events"
if smoke_status='timeout' bash "${smoke[@]}" "$stage/missing.png"; then
  echo 'Expected a timed-out activity start to fail the smoke check' >&2
  exit 1
fi
[[ ! -e $stage/missing.png ]]

: >"$smoke_events"
if ANDROID_SERIAL=physical-device bash "${smoke[@]}" "$stage/unowned.png"; then
  echo 'Expected a physical-device serial to fail the smoke check' >&2
  exit 1
fi
[[ ! -s $smoke_events ]]

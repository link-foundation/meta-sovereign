#!/usr/bin/env bash
set -euo pipefail

repo_root=$(git rev-parse --show-toplevel)
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

export PATH="$stage:$PATH"
export smoke_events="$stage/events"
export smoke_pid=$$
export smoke_app="$stage/Example App.app"
export smoke_screenshot="$stage/simulator launch.png"
mkdir "$smoke_app"
touch "$smoke_app/Info.plist"
printf '%s\n' '{"server":{"iosScheme":"capacitor","hostname":"localhost"}}' >"$smoke_app/capacitor.config.json"

cat >"$stage/plutil" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ $* == "-extract CFBundleIdentifier raw -o - $smoke_app/Info.plist" ]]
echo foundation.link.metasovereign
STUB

cat >"$stage/xcrun" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ $1 == simctl ]]
shift
printf '%s\n' "$*" >>"$smoke_events"
if [[ $1 == list ]]; then
  if [[ ${smoke_case:-} == no-phone ]]; then
    echo '{"devices":{}}'
  else
    devices=$(cat <<'JSON'
{
  "devices": {
    "com.apple.CoreSimulator.SimRuntime.iOS-27-9": [
      {"name":"iPhone Old","isAvailable":true,"udid":"OLD","deviceTypeIdentifier":"older-iphone-type"}
    ],
    "com.apple.CoreSimulator.SimRuntime.iOS-27-10-iPhone19": [
      {"name":"iPhone Unavailable","isAvailable":false,"udid":"UNAVAILABLE"},
      {"name":"iPad","isAvailable":true,"udid":"TABLET"},
      {"name":"iPhone New","isAvailable":true,"udid":"PREINSTALLED","deviceTypeIdentifier":"newer-iphone-type"}
    ],
    "com.apple.CoreSimulator.SimRuntime.tvOS-28-0": [
      {"name":"iPhone Wrong Platform","isAvailable":true,"udid":"WRONG","deviceTypeIdentifier":"wrong-type"}
    ]
  }
}
JSON
)
    if [[ ${smoke_case:-} == standard ]]; then
      jq '.devices["com.apple.CoreSimulator.SimRuntime.iOS-27-10"] = [
        {"name":"iPhone 18 Pro","isAvailable":true,"deviceTypeIdentifier":"pro-iphone-type"},
        {"name":"iPhone 18","isAvailable":true,"deviceTypeIdentifier":"standard-iphone-type"}
      ]' <<<"$devices"
    else
      printf '%s\n' "$devices"
    fi
  fi
  exit
fi
if [[ $1 == create ]]; then
  [[ $2 == 'Meta Sovereign Smoke '* ]]
  if [[ ${smoke_case:-} == standard ]]; then
    [[ $3 == standard-iphone-type && $4 == com.apple.CoreSimulator.SimRuntime.iOS-27-10 ]]
  else
    [[ $3 == newer-iphone-type && $4 == com.apple.CoreSimulator.SimRuntime.iOS-27-10-iPhone19 ]]
  fi
  echo PHONE
  exit
fi
if [[ $2 == PREINSTALLED ]]; then
  echo 'The preinstalled simulator has a failed data migration' >&2
  exit 3
fi
[[ $2 == PHONE ]]
case $1 in
  bootstatus)
    [[ $3 == -b && ${smoke_case:-} != boot-failed ]]
    ;;
  install) [[ $3 == "$smoke_app" ]];;
  uninstall) [[ $3 == foundation.link.metasovereign ]];;
  launch)
    if [[ ${smoke_case:-} == refused ]]; then
      exit 1
    fi
    echo "$3: $smoke_pid"
    ;;
  io)
    [[ $3 == screenshot ]]
    if [[ ${smoke_case:-} == dual-display && $4 == "$smoke_screenshot" ]]; then
      echo 'Cannot choose between 2 displays. Specify one with --display:' >&2
      echo '    --display=3  LCD-1 (primary-1) 2007x2853' >&2
      echo '    --display=1  LCD (primary) 1398x2034' >&2
      exit 22
    fi
    if [[ ${smoke_case:-} == bad-screenshot ]]; then
      echo 'Screenshot output is unavailable' >&2
      exit 22
    fi
    if [[ ${smoke_case:-} == dual-display ]]; then
      [[ $4 == --display=1 && $5 == "$smoke_screenshot" ]]
      echo 'primary preview' >"$5"
    else
      [[ $4 == "$smoke_screenshot" ]]
      echo preview >"$4"
    fi
    ;;
  shutdown|delete) ;;
  *) exit 1;;
esac
STUB

chmod +x "$stage/plutil" "$stage/xcrun"
smoke=("${1:-$repo_root/js/scripts/ios-simulator-smoke.sh}" "$smoke_app" "$smoke_screenshot")
bash "${smoke[@]}"
diff -u <(sed -E 's/^(create Meta Sovereign Smoke) [0-9]+ /\1 PID /' "$smoke_events") - <<EVENTS
list devices available --json
create Meta Sovereign Smoke PID newer-iphone-type com.apple.CoreSimulator.SimRuntime.iOS-27-10-iPhone19
bootstatus PHONE -b
install PHONE $smoke_app
launch PHONE foundation.link.metasovereign
io PHONE screenshot $smoke_screenshot
shutdown PHONE
delete PHONE
EVENTS

: >"$smoke_events"
rm "$smoke_screenshot"
smoke_case=standard bash "${smoke[@]}"
rg -x 'create Meta Sovereign Smoke [0-9]+ standard-iphone-type com.apple.CoreSimulator.SimRuntime.iOS-27-10' "$smoke_events"
[[ $(tail -n 1 "$smoke_events") == 'delete PHONE' ]]

: >"$smoke_events"
rm "$smoke_screenshot"
smoke_case=dual-display bash "${smoke[@]}"
rg -Fx 'primary preview' "$smoke_screenshot"
rg -Fx "io PHONE screenshot --display=1 $smoke_screenshot" "$smoke_events"
[[ $(tail -n 1 "$smoke_events") == 'delete PHONE' ]]

: >"$smoke_events"
rm "$smoke_screenshot"
if smoke_case=bad-screenshot bash "${smoke[@]}" 2>"$stage/error"; then
  echo 'Expected an unrelated screenshot failure to fail the smoke check' >&2
  exit 1
fi
rg -F 'Screenshot output is unavailable' "$stage/error"
[[ $(rg -c '^io PHONE screenshot ' "$smoke_events") == 1 && ! -e $smoke_screenshot ]]

: >"$smoke_events"
if smoke_case=refused bash "${smoke[@]}"; then
  echo 'Expected a failed launch to fail the smoke check' >&2
  exit 1
fi
[[ $(tail -n 1 "$smoke_events") == 'delete PHONE' ]]

: >"$smoke_events"
if smoke_case=boot-failed bash "${smoke[@]}"; then
  echo 'Expected a failed boot to fail the smoke check' >&2
  exit 1
fi
[[ $(tail -n 2 "$smoke_events") == $'shutdown PHONE\ndelete PHONE' ]]
if rg -q '^(install|launch) ' "$smoke_events"; then
  echo 'Unexpected app activity after a failed simulator boot' >&2
  exit 1
fi

: >"$smoke_events"
if smoke_case=no-phone bash "${smoke[@]}" 2>"$stage/error"; then
  echo 'Expected a missing runtime to fail the smoke check' >&2
  exit 1
fi
rg -F 'No available iPhone simulator' "$stage/error"
[[ $(cat "$smoke_events") == "list devices available --json" ]]

# Interpose a picker stub at the same relative path used by the launcher.
launcher="$stage/js/scripts/ios-simulator-smoke.sh"
picker="$stage/experiments/issue-56/ios-document-picker/run.sh"
mkdir -p "$(dirname "$launcher")" "$(dirname "$picker")"
cp "${smoke[0]}" "$launcher"
cat >"$picker" <<'STUB'
#!/usr/bin/env bash
set -euo pipefail
[[ $* == 'PHONE foundation.link.metasovereign project build results' ]]
[[ $(tail -n 1 "$smoke_events") == 'uninstall PHONE foundation.link.metasovereign' ]]
printf '%s\n' 'picker installed after uninstall' >>"$smoke_events"
STUB

: >"$smoke_events"
bash "$launcher" "$smoke_app" "$smoke_screenshot" project build results
rg -Fx 'picker installed after uninstall' "$smoke_events"
[[ $(tail -n 2 "$smoke_events") == $'shutdown PHONE\ndelete PHONE' ]]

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
    cat <<'JSON'
{
  "devices": {
    "com.apple.CoreSimulator.SimRuntime.iOS-27-9": [
      {"name":"iPhone Old","isAvailable":true,"udid":"OLD"}
    ],
    "com.apple.CoreSimulator.SimRuntime.iOS-27-10-iPhone19": [
      {"name":"iPhone Unavailable","isAvailable":false,"udid":"UNAVAILABLE"},
      {"name":"iPad","isAvailable":true,"udid":"TABLET"},
      {"name":"iPhone New","isAvailable":true,"udid":"PHONE"}
    ],
    "com.apple.CoreSimulator.SimRuntime.tvOS-28-0": [
      {"name":"iPhone Wrong Platform","isAvailable":true,"udid":"WRONG"}
    ]
  }
}
JSON
  fi
  exit
fi
[[ $2 == PHONE ]]
case $1 in
  bootstatus) [[ $3 == -b ]];;
  install) [[ $3 == "$smoke_app" ]];;
  launch)
    if [[ ${smoke_case:-} == refused ]]; then
      exit 1
    fi
    echo "$3: $smoke_pid"
    ;;
  io) [[ $3 == screenshot && $4 == "$smoke_screenshot" ]] && echo preview >"$4";;
  shutdown) ;;
  *) exit 1;;
esac
STUB

chmod +x "$stage/plutil" "$stage/xcrun"
smoke=("$repo_root/js/scripts/ios-simulator-smoke.sh" "$smoke_app" "$smoke_screenshot")
bash "${smoke[@]}"
diff -u "$smoke_events" - <<EVENTS
list devices available --json
bootstatus PHONE -b
install PHONE $smoke_app
launch PHONE foundation.link.metasovereign
io PHONE screenshot $smoke_screenshot
shutdown PHONE
EVENTS

: >"$smoke_events"
if smoke_case=refused bash "${smoke[@]}"; then
  echo 'Expected a failed launch to fail the smoke check' >&2
  exit 1
fi
[[ $(tail -n 1 "$smoke_events") == "shutdown PHONE" ]]

: >"$smoke_events"
if smoke_case=no-phone bash "${smoke[@]}" 2>"$stage/error"; then
  echo 'Expected a missing runtime to fail the smoke check' >&2
  exit 1
fi
rg -F 'No available iPhone simulator' "$stage/error"
[[ $(cat "$smoke_events") == "list devices available --json" ]]

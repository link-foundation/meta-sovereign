#!/usr/bin/env bash
set -euo pipefail

fixture=$(cd "$(dirname "$0")" && pwd)
runner=${1:-$fixture/run.sh}
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
export stage
export PATH="$stage/bin:$PATH"
storage="$stage/data/Containers/Shared/AppGroup/fixture/File Provider Storage"
mkdir -p "$stage/bin" "$stage/project/App/public" "$stage/project/App.xcodeproj" \
  "$stage/bundle/public" "$storage" "$stage/data/Containers/Data/Application/fixture/Documents"
touch "$stage/project/App/Info.plist" "$stage/project/App.xcodeproj/project.pbxproj"
printf 'original\n' > "$stage/project/App/public/index.html"
printf '\000\001\002\012\015\101\200\376\377' > "$storage/ios-picker-check.ms-attachment"

cat > "$stage/bin/xcrun" <<'STUB'
#!/usr/bin/env bash
set -eu
case $2 in
  get_app_container)
    case $5 in
      app) printf '%s\n' "$stage/bundle";;
      data) printf '%s\n' "$stage/data/Containers/Data/Application/fixture";;
      *) exit 1;;
    esac
    ;;
  spawn) printf '%s\n' 'fixture WebKit diagnostic';;
  *) exit 1;;
esac
STUB
cat > "$stage/bin/xcodebuild" <<'STUB'
#!/usr/bin/env bash
set -e
if [[ ${WRONG_HTML:-0} == 1 ]]; then
  printf 'other resource\n' > "$stage/bundle/public/index.html"
else
  cp "$stage/project/App/public/index.html" "$stage/bundle/public/index.html"
fi
exit "${TEST_STATUS:-0}"
STUB
for command in plutil ruby; do
  printf '#!/bin/sh\nexit 0\n' > "$stage/bin/$command"
done
chmod +x "$stage/bin/"*

invoke() {
  bash "$runner" device example.app "$stage/project" "$stage/build" "$stage/result"
}

invoke > "$stage/success.log"
rg -Fx 'iOS simulator installed the expected picker fixture HTML' "$stage/success.log"
rg -Fx 'iOS native document picker reopened the export with the expected 9 bytes' "$stage/success.log"

status=0
WRONG_HTML=1 invoke > "$stage/wrong.log" 2>&1 || status=$?
[[ $status == 1 ]]
rg -Fx 'iOS simulator did not install the expected picker fixture HTML' "$stage/wrong.log"

status=0
TEST_STATUS=65 invoke > "$stage/failure.log" 2>&1 || status=$?
[[ $status == 65 ]]
rg -Fx 'fixture WebKit diagnostic' "$stage/failure.log"
rg -Fx 'iOS native document picker saved the expected 9 bytes' "$stage/failure.log"
rg -Fx 'original' "$stage/project/App/public/index.html"

# An import cache or staged copy cannot stand in for the Files destination.
cp "$storage/ios-picker-check.ms-attachment" "$stage/data/Containers/Data/Application/fixture/Documents/"
printf truncated > "$storage/ios-picker-check.ms-attachment"
status=0
invoke > "$stage/corrupt.log" 2>&1 || status=$?
[[ $status == 1 ]]
rg -F 'iOS export did not match' "$stage/corrupt.log"

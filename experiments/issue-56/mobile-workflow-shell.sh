#!/usr/bin/env bash
# Check the actual workflow commands with mapfile unavailable, as on macOS.
set -euo pipefail

workflow_step=$(mktemp)
trap 'rm -f "$workflow_step"' EXIT
awk '
  /Install dependencies and build the mobile web assets/ { step = 1 }
  step && /^        run: \|/ { commands = 1; next }
  commands && /^          / { print substr($0, 11); next }
  commands { exit }
' .github/workflows/desktop-release.yml > "$workflow_step"
test -s "$workflow_step"

enable -n mapfile

npm() {
  case "$*" in
    'ci --no-audit --no-fund') project_installs=$((project_installs + 1)) ;;
    'ci --prefix js/mobile-build --ignore-scripts --no-audit --no-fund')
      mobile_installs=$((mobile_installs + 1))
      ;;
    'run build:mobile') builds=$((builds + 1)) ;;
    *) return 1 ;;
  esac
}

ln() {
  [[ "$*" == '-s ../js/mobile-build/node_modules/@capacitor node_modules/@capacitor' ]]
  links=$((links + 1))
}

node() {
  if [[ "$1" == 'js/scripts/mobile-platform.mjs' ]]; then
    [[ "$*" == "js/scripts/mobile-platform.mjs $MOBILE_PLATFORM sync" ]]
    syncs=$((syncs + 1))
  else
    command node "$@"
  fi
}

for platform in ios android; do
  export MOBILE_PLATFORM="$platform"
  project_installs=0
  mobile_installs=0
  builds=0
  links=0
  syncs=0
  # shellcheck source=/dev/null
  source "$workflow_step"
  [[ "$project_installs $mobile_installs $builds $links $syncs" == '1 1 1 1 1' ]]
  printf '%s\n' "Verified lockfile installs and sync for $platform without mapfile."
done

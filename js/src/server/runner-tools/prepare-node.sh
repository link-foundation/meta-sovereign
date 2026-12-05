#!/bin/sh
set -eu
umask 077

# Node.js v26.14.0 signed release checksums, using the same version as desktop CI.
version=v26.14.0
case "$(uname -s):$(uname -m)" in
  Linux:x86_64)
    platform=linux-x64
    digest=a7fa9204c3f21869de0e3e6658ad8fbd119ade99de373d5791c3b72a7f34341c
    ;;
  Linux:aarch64|Linux:arm64)
    platform=linux-arm64
    digest=206121672327663b8b41d73a3a72bd412f4e5d336aad55cbdb3abe4af06787c7
    ;;
  Darwin:x86_64)
    platform=darwin-x64
    digest=beb83702da2b17cef03a9b714ece776ccdc4cc424c21d6403e4f5d12d9a74ce8
    ;;
  Darwin:arm64)
    platform=darwin-arm64
    digest=1c65aaa7d4f1a86e3448f09c536ea45f6e23e2ef472390eee080e9a8deb9a1fe
    ;;
  *) exit 1 ;;
esac

metadata() {
  case "$platform" in
    linux-*) stat -c '%u %a' "$1" ;;
    darwin-*) stat -f '%u %Lp' "$1" ;;
  esac
}

owned_directory() {
  [ ! -L "$1" ] && [ -d "$1" ] || return 1
  info=$(metadata "$1") || return 1
  [ "${info% *}" = "$uid" ] && [ "$((0${info#* } & $2))" -eq 0 ]
}

runtime() {
  executable="$1/bin/node"
  npm="$1/lib/node_modules/npm/bin/npm-cli.js"
  [ ! -L "$executable" ] && [ -f "$executable" ] && [ -x "$executable" ] &&
    [ ! -L "$npm" ] && [ -f "$npm" ] &&
    [ "$("$executable" --version)" = "$version" ]
}

home=$(cd -P "${HOME:?}" && pwd -P)
uid=$(id -u)
owned_directory "$home" 0022
cache="$home/.meta-sovereign-runner-tools"
if [ "$1" = install ]; then
  mkdir -m 700 "$cache" 2>/dev/null || :
fi
owned_directory "$cache" 0077

name="node-$version-$platform"
destination="$cache/$name-$digest"
if [ ! -e "$destination" ] && [ ! -L "$destination" ] && [ "$1" = install ]; then
  stage=$(mktemp -d "$cache/node-stage-XXXXXXXX")
  trap 'rm -rf "$stage"' EXIT
  trap 'exit 1' HUP INT TERM
  archive="$stage/$name.tar.gz"
  curl --proto '=https' --proto-redir '=https' --fail --silent --location \
    --connect-timeout 10 --max-time 60 --max-filesize 67108864 \
    --output "$archive" "https://nodejs.org/dist/$version/$name.tar.gz"
  case "$platform" in
    linux-*) actual=$(sha256sum "$archive") ;;
    darwin-*) actual=$(shasum -a 256 "$archive") ;;
  esac
  [ "${actual%% *}" = "$digest" ]
  tar -xzf "$archive" --no-same-owner -C "$stage"
  bundle="$stage/$name"
  chmod 700 "$bundle"
  owned_directory "$bundle" 0077
  runtime "$bundle"

  # renameSync publishes exactly one verified directory if cold Starts race.
  "$bundle/bin/node" --input-type=module --eval '
    import { renameSync } from "node:fs";
    try {
      renameSync(process.argv[1], process.argv[2]);
    } catch (error) {
      if (error.code !== "EEXIST" && error.code !== "ENOTEMPTY") throw error;
    }
  ' "$bundle" "$destination"
fi
owned_directory "$destination" 0077
runtime "$destination"
printf '%s\n' "$destination"

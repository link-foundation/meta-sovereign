#!/usr/bin/env bash
set -euo pipefail

swiftly_pkg="$RUNNER_TEMP/swiftly.pkg"
curl --fail --location --silent --show-error https://download.swift.org/swiftly/darwin/swiftly-1.2.0.pkg -o "$swiftly_pkg"
echo "a1b48692b00ea6902957423473c87bee7c7f3e18c015a4a09317102f6820b987  $swiftly_pkg" | shasum -a 256 --check
installer -pkg "$swiftly_pkg" -target CurrentUserHomeDirectory
"$HOME/.swiftly/bin/swiftly" init --skip-install --assume-yes --no-modify-profile
# The verified installation creates this environment file on the runner.
# shellcheck source=/dev/null
. "$HOME/.swiftly/env.sh"
swiftly install 6.4.3 --use --assume-yes
echo "$HOME/.swiftly/bin" >> "$GITHUB_PATH"

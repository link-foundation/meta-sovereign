# Windows NSIS installer packaging

Both Windows installer jobs at `bd5fd859ee22b118e9e288a38f9224e6156a4d2e` report `unterminated string parsing line at <command line>:43`. The fault appears at lines 720 and 762 in the x64 log and lines 718 and 760 in the ARM64 log. The same targets passed on the parent. [Windows x64 log](https://github.com/link-foundation/meta-sovereign/actions/runs/47110039300/job/144266753810) · [Windows ARM64 log](https://github.com/link-foundation/meta-sovereign/actions/runs/47110039300/job/144266753851)

electron-builder submits `-X` directives containing quoted values through `makensis.cmd`. The patched command runner escapes the quotes for the batch command, which forwards the arguments to the compiler. The Windows build now stages the builder's verified NSIS distribution in a temporary directory and uses the builder's native `Bin/makensis.exe` route. The compiler receives the argument values in one native parse. The build removes the staged copy when it finishes or fails.

`node --test --test-concurrency=1 js/tests/desktop-nsis-toolset.test.js js/tests/desktop-updater-compatibility.test.js js/tests/command-process.test.js` checks compiler and resource staging, cleanup, direct toolsets, existing update feeds, and argument handling.

The probe `node experiments/issue-56/windows-nsis-toolset.mjs <extracted-bundle-directory>` exercises the installed builder's CLI parser and toolset selector. It selected `Bin/makensis.exe` and found the compiler, plugin and elevation helper in the staged copy of `nsis-bundle-3.12.tar.gz`. The downloaded archive matched the builder's SHA-256 pin `56997fdefe25e7928a1a68b4583d08b240b66cf660234053b20131a74cc082f4`. The two hosted Windows jobs verify compilation and artifact creation. [Official NSIS bundle](https://github.com/electron-userland/electron-builder-binaries/releases/tag/nsis%401.2.1)

Both Windows jobs passed the desktop build and smoke test on `f3db67672c3f957c82405514397a405f067ce284`. The electron-builder report includes the original failing revision, verified workaround and suggested Windows quoting regression. [Windows x64](https://github.com/link-foundation/meta-sovereign/actions/runs/47113211576/job/144278402681) · [Windows ARM64](https://github.com/link-foundation/meta-sovereign/actions/runs/47113211576/job/144278402483) · [electron-builder issue 10689](https://github.com/electron-userland/electron-builder/issues/10689)

## NSIS 3.13 bundle layout

The Windows builds at `54e9a885` reached Electron Builder's installer step.
Both downloaded the same NSIS 3.13 release, then the adapter failed before
launching NSIS. The ARM64 and x64 job logs report `ENOENT` at lines 454 and
460 respectively. The checksum-verified `nsis@2.0.4` bundle and its own
wrapper place `makensis.exe` directly in `windows`, whereas the earlier
bundle places it in `windows/Bin`. [Windows ARM64](https://github.com/link-foundation/meta-sovereign/actions/runs/47463446165/job/145497234629) · [Windows x64](https://github.com/link-foundation/meta-sovereign/actions/runs/47463446165/job/145497234701) · [Official bundle](https://github.com/electron-userland/electron-builder-binaries/releases/tag/nsis%402.0.4)

The adapter now puts the new compiler at `Bin/makensis.exe` in the temporary
custom toolset while preserving the original verified bundle, plugins and
elevation helper. The old layout and a direct compiler path still work.
Electron Builder's open fix selects the appropriate compiler path for each
bundle and preserves the single native argument parse. [Upstream pull request](https://github.com/electron-userland/electron-builder/pull/10676)

```sh
node --test --test-concurrency=1 js/tests/desktop-nsis-toolset.test.js
bash experiments/issue-56/desktop-registry.sh /path/to/locked/node_modules /path/to/nsis-bundle
```

The 3.13 regression fails with the original `ENOENT`. The isolated check with
Electron Builder `27.0.0-alpha.16` passed 27 tests. The builder then selected
the staged compiler from the actual NSIS 3.13 distribution and found the
plugin and elevation helper. The probe verifies selection and cleanup on
Linux. Native Windows installer builds and launches run in GitHub Actions.

[Hosted failures, regression and bundle evidence](data/nsis-3.13-layout.tar.gz).

Both hosted Windows jobs passed on `ff899fbf`. Each built its installer and
portable executable with NSIS 3.13. The ARM64 build records those targets at
lines 575 and 583. The x64 build records them at lines 576 and 584.
[Windows ARM64](https://github.com/link-foundation/meta-sovereign/actions/runs/47465503695/job/145502465960) ·
[Windows x64](https://github.com/link-foundation/meta-sovereign/actions/runs/47465503695/job/145502466125)

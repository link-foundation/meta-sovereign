# Dependency and transport audit

Related work: <https://github.com/link-foundation/meta-sovereign/pull/57>.

## December 7 archive dependency patches

The December 7 npm audit compared 47 declared package channels. The root
lockfile now uses `glob` 15.0.2 and `tar` 8.1.4. The mobile build lockfile
uses the same `tar` version. npm 12.2.3 regenerated both lockfiles with
install scripts disabled. The root lockfile passed a frozen-install dry run.
Electron's locked ASAR module archived and extracted the exact fixture entry
with the new `glob`. A clean mobile install extracted the Android and iOS
templates through Capacitor with the new `tar`. Six focused mobile CLI and
lockfile tests passed, and both npm audits reported zero advisories.
[Glob release](https://github.com/isaacs/node-glob/releases/tag/v15.0.2) ·
[Tar release](https://github.com/isaacs/node-tar/releases/tag/v8.1.4) ·
[Registry snapshot](data/dependencies-2026-12-07.json) ·
[Focused results](evidence/local/december-7-dependency-patches.log)

### December 7 Rust lockfile

The crates.io index reports `memchr` 2.8.4 as the latest stable version.
The existing `nom` constraint accepts it. Only the version and checksum for
`memchr` changed in the Rust lockfile. The other registry crates,
`links-notation` 0.32.0 and `nom` 8.0.0, match the latest stable versions.
All four focused Lino HTTP tests passed with one build job and one test
thread on the available Rust 1.100.0. CI uses the pinned Rust 1.100.1.
[Crate release](https://crates.io/crates/memchr/2.8.4) ·
[Upstream changes](https://github.com/BurntSushi/memchr/compare/2.8.3...2.8.4) ·
[Focused results](evidence/local/december-7-rust-dependency-patch.log)

## December 6 packaging and staged-file refresh

The December 6 npm registry audit checked 47 declared package channels. The
new releases were Electron Builder 27.0.0-alpha.17 on the existing prerelease
channel and lint-staged 17.7.0. npm 12.2.3 updated the lockfile with install
scripts disabled. Builder now invokes its bundled Windows NSIS compiler
directly, and lint-staged uses Git stdin for file lists and improves recovery
of unstaged edits. The installed packages passed 32 focused Node checks for
the pre-commit hook, native prebuild filtering, NSIS toolsets, desktop metadata
and downloader compatibility. Hosted native Windows packaging remains paused.
[Builder release](https://github.com/electron-userland/electron-builder/releases/tag/electron-builder%4027.0.0-alpha.17) · [lint-staged release](https://github.com/lint-staged/lint-staged/releases/tag/v17.7.0)

## December CI toolchain refresh

The [December registry audit](data/tools-2026-12-05.json) records the current
runtime releases, exact Docker digest and each pinned workflow action. The
workflow toolchain now uses Bun 1.4.5, Rust 1.100.1, Swift 6.4.3,
cargo-audit 0.23.0 and zizmor 1.33.1. The workspace still supports the
declared minimum Rust version.

A December 6 audit checked the 21 pinned GitHub Actions against their upstream
release or commit references. Both cargo-audit jobs now use the verified commit
for install-action 2.90.16. CodeQL remains pinned to action 4.39.5, the latest
action tag in the repository that also publishes separate bundle releases.
[install-action release](https://github.com/taiki-e/install-action/releases/tag/v2.90.16) · [CodeQL action release](https://github.com/github/codeql-action/releases/tag/v4.39.5)

## Rust Links Notation refresh

The native Rust server now uses Links Notation 0.32.0, matching the
JavaScript parser release. Cargo changed only the parser lock entry. The
downloaded crate matches the checksum from crates.io. The lockfile already
uses the latest stable versions of its two transitive crates, nom 8.0.0 and
memchr 2.8.3.

The [focused wire tests](../../../rust/crates/meta-sovereign-server/tests/lino_wire.rs)
pass both the JavaScript interoperability vectors and malformed input
boundaries. The isolated local run used the installed Rust 1.99.0 with
`--ignore-rust-version`, one build job, and debug information disabled.
The refreshed workflow pins Rust 1.100.1 for hosted runs.

[Registry metadata and test log](data/rust-registry-wire.tar.gz).

## December Capacitor refresh

The optional iOS, Android, CLI and core packages move together to Capacitor
9.1.0. The CLI launcher opts out of Capacitor's telemetry, which version 9
otherwise enables for some agent-driven runs. The wrapper regression fails
against the previous launcher because the child process receives no opt-out.

The [isolated rehearsal](../../../experiments/issue-56/mobile-registry.sh)
passed nine focused checks, generated and synchronized both native projects
and verified byte-for-byte copies of the shared HTML and JavaScript bundle.
The generated projects require iOS 16 or Android API 26 at runtime. GitHub
Actions builds the unsigned iOS simulator app and Android debug APK.
Device launch and signed distribution require separate evidence.

[Rehearsal logs](data/mobile-registry.tar.gz).

The [first hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47461369690/job/145487451076)
stopped at the dependency step with `mapfile: command not found`. The
[first hosted Android job](https://github.com/link-foundation/meta-sovereign/actions/runs/47461369690/job/145487451480)
stopped at SDK installation with `sdkmanager: command not found`.
The pinned Android SDK setup action now installs the command-line tools
before requesting the SDK platform and build-tools packages.

After replacing `mapfile`, the [next hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47461822363/job/145488965833)
built the web assets and reached Capacitor, which could not resolve the iOS
platform from the ad-hoc installation. The workflow scanner also flagged
that installation.
CI now installs the [dedicated mobile lockfile](../../../js/mobile-build/package-lock.json)
with scripts disabled. The [workflow regression](../../../experiments/issue-56/mobile-workflow-shell.sh)
verifies both `npm ci` calls and the platform sync command with `mapfile`
disabled. A clean installation from the lockfile passed ten focused tests
and synchronized both generated projects with npm offline. The workflow
scanner reports zero findings after the change.

[Locked mobile rehearsal and diagnostic excerpts](data/mobile-locked-workflow.tar.gz).

The isolated Capacitor installation still resolved `tar` 7.5.24 through
the CLI. Its lockfile audit reported one high-severity dependency. The
mobile manifest now uses the same `tar` 8.1.2 override as the root
manifest. After a frozen install with scripts disabled, Capacitor's own
extractor unpacked both native templates with that version. The revised
mobile lockfile audit reported zero vulnerabilities and runs alongside the
root audit in CI.

[Template extraction probe](../../../experiments/issue-56/mobile-build-archive.mjs) · [Audit and extraction logs](data/mobile-build-archive.tar.gz)

At `54e9a885`, the [hosted Android job](https://github.com/link-foundation/meta-sovereign/actions/runs/47463446165/job/145494322476)
installed the SDK, synchronized the locked web assets and completed
`:app:assembleDebug` with all 51 Gradle tasks executed. The Android emulator
and physical device checks still require runtime evidence.

At `ff899fbf`, the [hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47465503695/job/145501153706)
synchronized the locked web assets and compiled the unsigned simulator app
with `CODE_SIGNING_ALLOWED=NO`. The [build result](https://github.com/link-foundation/meta-sovereign/actions/runs/47465503695/job/145501153706#step:8:1)
records `BUILD SUCCEEDED`. Simulator launch, physical device use and signed
distribution still require runtime evidence.

The mobile workflow now also installs the unsigned app on the newest available
iPhone simulator, checks that the process stays alive across a screenshot and
uploads the screenshot as a workflow artifact. The
[shell rehearsal](../../../experiments/issue-56/ios-simulator-smoke.sh)
verifies selection across several available runtimes, shutdown after a failed
launch and explicit failure when no iPhone simulator is available. The first
hosted run of the launch step will verify the actual simulator behavior.

The mobile matrix now uses the repository's job-index concurrency key. The
existing writer-policy test caught the nonconforming key, and all five writer
and cache-policy checks pass with the corrected key.
[Hosted compile and local rehearsal evidence](data/ios-simulator-smoke.tar.gz).

The Android job also installs its debug APK on a hosted API 36 AOSP emulator,
starts the app's launcher activity and verifies that the same process survives
the screenshot. The [pinned emulator runner](https://github.com/ReactiveCircus/android-emulator-runner/tree/a421e43855164a8197daf9d8d40fe71c6996bb0d)
supplies the owned emulator serial. The
[shell rehearsal](../../../experiments/issue-56/android-emulator-smoke.sh)
checks correct activity selection and rejects an unowned physical-device
serial or a timed-out launch. The first hosted emulator run will confirm the
launch and upload its screenshot.

[Android emulator rehearsal](data/android-emulator-smoke.tar.gz).

On `06349d77`, the [iOS launch job](https://github.com/link-foundation/meta-sovereign/actions/runs/47467064782/job/145506366199)
compiled the app and then failed when a simulator runtime identifier ended in
`iPhone19`. The selector now extracts and sorts the numeric iOS version while
allowing a device suffix. The shell regression reproduces the hosted parser
error and verifies selection, screenshot creation and cleanup after the fix.

The [Android launch job](https://github.com/link-foundation/meta-sovereign/actions/runs/47467064782/job/145506366392)
booted the emulator and installed the APK. The package-only activity start
exited before the script printed its output. Capacitor's manifest declares a
launcher filter without the default category used by an implicit
[`startActivity` call](https://developer.android.com/guide/components/intents-filters).
The smoke check now resolves the launcher component from the installed app,
starts that exact component and reports the native error on refusal. Local
rehearsals verify component selection, rejected resolution and launch errors.
The hosted launch and screenshot checks are still required.

[Hosted failure excerpts and focused shell evidence](data/mobile-launch-component.tar.gz).

### Verify the mobile startup screenshots

On `a1d3b0f7`, the [hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47471650730/job/145521385825#step:9:1)
compiled the unsigned app and returned its running PID. `simctl io screenshot`
exited with code 22 because the iPhone Duo exposed two screens. The smoke
check now retries with the screen that `simctl` identifies as `(primary)`.
The focused rehearsal reproduces the exact failure, verifies the selected
screen and checks that unrelated screenshot errors still surface.

The [hosted Android job](https://github.com/link-foundation/meta-sovereign/actions/runs/47471650730/job/145521386109)
launched the explicit activity and uploaded a screenshot of the static shell.
In a 320 × 640 Chromium fixture, delaying the bundled script beyond the old
two-second wait produces the same static screen. The smoke check now waits
for the bundled application and its Capacitor offline recovery banner before
capturing the screenshot. The app's debug WebView shares its readiness over
a temporary emulator-only forwarding rule, which is removed on exit. On
failure, the check prints bounded WebView diagnostics for that app process.
The [Chromium rehearsal](../../../experiments/issue-56/android-webview-ready.mjs)
verifies that the check waits through the static screen and finishes after
the offline controls render. The shell rehearsal checks cleanup and refusal
to capture a static screen.

The [next hosted Android job](https://github.com/link-foundation/meta-sovereign/actions/runs/47474201012/job/145529667060)
observed the WebView's recovery controls after launching the installed app on
the emulator. It then uploaded the 320 × 640 capture. The screen shows the
offline badge, server startup instructions, and mobile navigation.

![Hosted Android emulator shows the offline app and server recovery instructions](../../screenshots/issue-56-mobile-startup/hosted-android-offline.png)

The [hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47474201012/job/145529667435)
built and launched the unsigned app. Lines 3183–3189 of the raw job log
record the two displays and a successful PNG capture on the 1398 × 2034
primary display after the retry. The captured app shows the offline badge
and server recovery instructions behind the first-run tutorial.

![Hosted iPhone simulator shows the offline app and first-run tutorial](../../screenshots/issue-56-mobile-startup/hosted-ios-offline.png)

[Before and after screenshots](../../screenshots/issue-56-mobile-startup) ·
[Hosted excerpts and regression results](data/mobile-startup-screenshots.tar.gz) ·
[Hosted Android capture and logs](data/mobile-startup-hosted-589e758b.tar.gz) ·
[Hosted iOS capture and logs](data/ios-startup-hosted-589e758b.tar.gz).
Physical-device connectivity and signed distribution require separate evidence.

### Verify startup without a signing account

The [Desktop release workflow at `73d13c7e`](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202) passed all eight preparation, build and launch jobs. Distribution was skipped on the pull request.

- The iOS job compiled with `CODE_SIGNING_ALLOWED=NO`, launched on an iPhone simulator and uploaded a 1398 × 2034 capture. See [build and launch steps](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/job/145564904363#step:8:1) and the [simulator capture](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/artifacts/15918567867).
- The macOS job selected ad-hoc signing and launched the packaged arm64 app. It reported one visible window, a ready backend and a clean, drained shutdown. See [macOS launch](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/job/145565760758#step:15:1) and the [packaged launch capture](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/artifacts/15917654398).
- The Android debug APK launched on the hosted emulator and rendered the offline recovery controls. See [Android launch](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/job/145564904628#step:13:1) and the [emulator capture](https://github.com/link-foundation/meta-sovereign/actions/runs/47485131202/artifacts/15917918296).

The [case archive](data/native-startup-hosted-73d13c7e.tar.gz) retains the run metadata, numbered excerpts and all three capture ZIPs. The collector verified each ZIP's SHA-256 against its GitHub artifact, its source commit and its PNG dimensions. See the [archive checksums](data/native-startup-hosted-73d13c7e.tar.sha256.json).

R-AA19 covers starting without a developer account and documenting distribution with one. The guide covers the developer team, bundle ID, app record, archive and Organizer upload. Signed distribution, physical-device connections and cache transfer retain their own verification requirements. See the [distribution guide](../../USER-GUIDE.md#distribute-to-ios-devices), [App Store Connect app records](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/) and [Xcode distribution](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases).

### Declare the bundled mobile origins

Capacitor iOS 9.1.0 uses `capacitor` when WKWebView already handles the configured scheme. The previous `iosScheme: "https"` therefore declared the same origin for both apps while iOS loaded `capacitor://localhost`. The package digest matched the lockfile and the extracted Swift source matched the published source commit. See [Capacitor's scheme normalization](https://github.com/ionic-team/capacitor/blob/7f7624b1464c20c73bca0658202dfbb7123a87da/ios/Sources/Capacitor/CAPInstanceDescriptor.swift#L145-L157).

The iOS build now declares its existing `capacitor://localhost` origin. Android uses `https://localhost`. To reproduce the mismatch, run `node --test --test-name-pattern='configured mobile app origins' js/tests/server-cors.test.js` with the previous Capacitor configuration. The check fails at the origin comparison. With the new configuration, all 12 CORS tests passed. A temporary loopback server refused both mobile origins by default, echoed each explicitly allowed origin on the preflight and discovery probe, and continued refusing the opaque `null` origin. The iPhone simulator smoke checks the packaged configuration before launch.

The [mobile guide](../../../mobile/README.md) explains how to set the server URL and explicitly allow the app origin when a trusted HTTPS backend is already reachable. Physical device connectivity, LAN discovery and cross-device replication under R-AA20 still require their own verification.

## December runner launcher refresh

The runner's embedded npm lock now pins Bun 1.4.5 and Start Command 0.46.0.
The four focused tests passed, including validation of the versions,
registry origins and integrity entries transmitted to the execution host.
A native Screen fixture with Node on PATH and no npm on PATH passed both
cold and warm launch, then stopped the owned process. Configured launchers
and working launchers already on PATH retain priority.

[Runner verification logs](data/runner-registry-december.tar.gz).

## December desktop packaging refresh

The Electron peer range now starts at 45.6.1, and Electron Builder stays on
the 27 prerelease channel at 27.0.0-alpha.16. The lockfile uses glob 15.0.0
for dependencies that share the glob override.

The [isolated rehearsal](../../../experiments/issue-56/desktop-registry.sh)
matched the staged tools to the manifest and lockfile, passed 23 packaging
and command checks, and confirmed that the builder selects the native NSIS
compiler from the checksum-verified bundle fixture. The fixture checks
argument configuration and cleanup on Linux. Native packaging and launch
checks run in GitHub Actions.

[Rehearsal and audit logs](data/desktop-registry.tar.gz).

## December development tool refresh

The lockfile updates Changesets, cross-spawn, ESLint, eslint-config-prettier,
lint-staged, Prettier and Secretlint. Secretlint 14 bundles the recommended
preset and resolves the same rule ID from the existing configuration. The
standalone preset package is deprecated and has been removed.

The previous command helper fails to load cross-spawn 8 because the new
release exposes named exports. The updated helper imports those exports.
The [isolated rehearsal](../../../experiments/issue-56/development-registry.sh)
compares installed versions with the lockfile and runs three command tests,
the changed lint and secret-scanning tools, a staged formatting check and
Changesets release planning in a disposable repository. All passed on Linux.
npm 12.2.3 found zero lockfile advisories. Platform checks run in GitHub Actions.

[Rehearsal and audit logs](data/development-registry.tar.gz).

### Apply the pinned formatter across existing documentation

The [hosted lint job on `a1d3b0f7`](https://github.com/link-foundation/meta-sovereign/actions/runs/47471650623/job/145525579660)
reported zero ESLint errors and failed the Prettier step for 31 files. The
locked Prettier 3.10.2 reproduces all 31 failures on `43f62978`. Prettier
3.9.10 accepts the same 30 Markdown files and flags the runner dependency JSON.
The formatting refresh applies the pinned version to those 31 paths.

The [content check](../../../experiments/issue-56/verify-format-refresh.mjs)
compares parsed Markdown after ordinary prose wrapping is normalized and
compares the runner dependencies as JSON. It verified all 31 files. The
focused Prettier check passed for the same paths.

[Before and after logs and file list](data/format-refresh-3.10.2.tar.gz).

## December browser and command runner refresh

Browser Commander 0.35.1 and the release scripts use the same Command Stream
3.0.1. Playwright and Playwright Core both resolve to 1.65.2. The accessibility
check uses axe-core 4.14.1. The isolated browser and release installation
matched all 53 staged tarball integrity entries to the project lockfile.

The follow-up Browser Commander 0.35.2 changes its version, documentation,
duplication baseline and one upstream example test. A file-by-file comparison
of both npm tarballs verified identical runtime source. The upstream patch uses
the same dependency constraints. [Browser Commander 0.35.2](https://github.com/link-foundation/browser-commander/releases/tag/v0.35.2).

[Browser Commander comparison and post-refresh registry audit](data/browser-commander-0352.tar.gz).

All 63 focused browser policy, preparation and offline release checks passed,
including the contract that a nonzero release command rejects. Two native
Chromium 159.0.8154.6 checks also passed. Search preserved the owner draft and
closed the subsequently idle browser. Collection and refresh reused the
same process and target, and a cached read opened no browser. The browser
fixtures intercepted every provider request. axe-core found a missing field
label in a separate offline fixture and cleared that finding after labeling.

The initial focused run lacked its installer fixture and failed while copying
that file. The isolated runner now includes the original fixture. Full
browser and platform checks run on GitHub Actions.

[Registry and focused runtime evidence](data/browser-registry-runtime.tar.gz).

## December codec and toolchain refresh

Links Notation 0.32.0 and Lino Objects Codec 1.2.0 share the same locked
copies with Lino REST. The codec release includes the correction from
[object-codec issue 81](https://github.com/link-foundation/lino-objects-codec/issues/81).
Readable replies, saved records and recovery archives use that correction
directly. Binary packet compatibility and explicit JSON opt-in retain their
existing tests.

The isolated test tree stages the exact registry packages without editing the
workspace installation. Node, Deno and Bun each passed 27 focused checks of
readable and binary transport, HTTP negotiation and recovery archives. The
first Deno probe mapped the application imports but still resolved the old
codec inside Lino REST. A copied Lino REST package in the isolated
`node_modules` resolves the same codec as the server and produced the passing
result. The isolated production web bundle also rebuilt from those packages.

The codec requires Node 26.13.1 and npm 12.2.3. CI and the container images pin
Node 26.14.0. The private runner pins four archive hashes from the
[release's signed checksum file](https://nodejs.org/dist/v26.14.0/SHASUMS256.txt.asc).
A native Linux Screen fixture rejected the corrupt download, then started
and stopped the owned application through the verified cached runtime on
both cold and warm starts. Hosted container and desktop checks still need
verification on the pushed revision.

[Registry, runtime and runner evidence](data/lino-registry-codec.tar.gz).

## December registry refresh

The [December 5 registry snapshot](data/dependencies-2026-12-05.json) covers
46 direct, optional, development, peer and overridden packages. The prior
audit classified the local `picomatch` tarball as a prerelease because its
filename contains `7-patched`. It queried a nonexistent `next` tag and stopped
with HTTP 404. The audit now checks the registry prerelease channel only for
a version constraint with a prerelease suffix. The apply helper preserves the
local tarball, whose compatibility patch remains part of the locked install.

The lockfile advances PDF.js Serverless to 2.1.2 and `tar` to 8.1.2. npm 12.2.3
regenerated the lockfile with scripts disabled, and the registry audit found zero
advisories for this lockfile. The focused Node run used the isolated registry
tarball to verify PDF extraction, scan inspection and the release lockfile checks.
It passed all 21 cases. Deno uses an isolated import map for the same package
and passes five focused PDF checks. The registry snapshot also identifies further updates,
including new codec, browser and mobile releases with separate compatibility
and platform verification requirements.

[Registry, runtime and lockfile evidence](data/assignment-registry-refresh.tar.gz).

### December 5 afternoon registry check

The follow-up scan reviewed all 46 declared npm package channels. Browser
Commander 0.35.3 and `tar` 8.1.3 were the new releases. The Browser Commander
tarball comparison found two runtime source changes. Click and fill now
translate the legacy scrolling option to the current option. The released
click regression fails against 0.35.2 on the deprecated-option message. It
passes with the other two focused scrolling checks on 0.35.3. The root and
the isolated mobile build lockfiles use `tar` 8.1.3. A frozen mobile install
and actual Capacitor extraction pass for both native templates. Both npm
lockfile audits report zero advisories. The root uses the existing local
Picomatch compatibility patch and keeps mobile and desktop peers optional.
[Registry snapshot and focused checks](data/december-5-registry-followup.tar.gz)

## Teleproto and startup media repair

Teleproto 1.236.0 supplies Telegram API layer 236. On the exact registry
tarball, the old startup condition required layer 232 and skipped media
repair entirely. The focused startup test timed out waiting for the repair
event. Startup now accepts the bundled fallback layer or a newer layer and
stores the completed repair under the active layer and schema revision. A
marker saved on layer 232 cannot hide an unread media repair on layer 236.

Use the [isolated rehearsal](../../../experiments/issue-56/teleproto-layer.sh)
with the locked npm tarball. It verifies its integrity and runs 73 focused
checks each on Node, Deno and Bun. The checks include startup repair, current
message types, used SDK methods, legacy session files, SDK contact discovery
and rich media. The tests use fake credentials or local fixtures, without an
authenticated Telegram account. [Reproduction and logs](data/teleproto-layer.tar.gz).

The audit reads primary npm registry metadata for every direct dependency, optional dependency, development dependency, peer dependency and explicit override. It retains the project's existing prerelease channel for Electron Builder (`next`); blindly following `latest` would downgrade 27.x to 26.x. Reference overrides follow their direct dependency. `experiments/issue-56/dependency-audit.mjs` reproduces the audit sequentially.

The initial results are preserved in `data/dependencies-2026-11-09.json`. They identify updates to Links Notation, the object codec, browser-commander, Playwright, Teleproto, Electron, Electron Builder, ESLint, jscpd, lino-arguments, glob and minimatch. The required default transport dependency, lino-rest-api, is added at the newest published version, 0.2.1; the pinned GitHub main manifest says 0.2.2, which is not yet published. Adding the dependency alone does not satisfy the transport requirement.

`data/tools-2026-11-09.json` records primary release sources for each CI action and runtime, npm, cargo-audit, zizmor, Swiftly and the Docker manifest digest. It distinguishes CodeQL action tags from the independently released CodeQL bundle. Python's FTP directories also contain prereleases: the audit uses published, non-prerelease release metadata instead of treating the newest directory as stable. Node's supported minimum remains unchanged; CI and containers use the newest stable release.

The update refreshes the resolved lockfile with installation scripts disabled locally. Parser and object-codec reference overrides avoid retaining older incompatible copies under the associative stack's dependencies. This needs focused storage, pattern and browser regression checks plus the existing CI matrices; it is not evidence that all requested stack integrations are finished.

## Binary transport experiment

`experiments/issue-56/lino-binary-probe.mjs` is bounded to a 128 MiB heap, a 1 MiB stack and finite binary graph limits. It verifies that typed object-codec ASTs round-trip through the current BinaryLinoCodec, including empty collections/strings, Unicode, numeric-looking strings and nested values. It also records an unsuccessful alternative: generic parsing/printing of readable object text does not preserve its indentation semantics. The binary adapter must preserve the typed tree and unary containers.

The published Lino REST codec rejects binary media types. A separate minimal check confirms that its content negotiator selects `text/lino` for `text/lino;q=0, */*;q=1` when that is the only supported format, violating the explicit exclusion. Upstream reports [binary transport #10](https://github.com/link-foundation/lino-rest-api/issues/10) and [negotiation #11](https://github.com/link-foundation/lino-rest-api/issues/11) include reproductions, observed versions, local adapter approaches and suggested tests. Their source bodies are retained under `experiments/issue-56/`. Neither report completes the local transport acceptance criterion.

## Focused validation

After updating the lockfile and sharing parser/codec versions, 24 focused storage, pattern, browser-policy launch and release-lockfile tests passed with one test process and a 384 MiB heap limit. The bounded binary probe passed both typed round-trips. The web bundle rebuilt in 1.1 seconds. Changed JavaScript passed ESLint and formatting. Full runtime, browser and native/container builds remain assigned to existing CI for the pushed commit.

## Readable numeric values

Cross-language vectors exposed a separate upstream 0.9.5 defect: readable and single-line encoders write an unsafe integer Number such as `1e18` as a bare integer, while their reader deliberately preserves that token as a string. This loses the type of an already-existing Number, independently of precision lost before serialization. The finite offline reproduction and proposed `formatNumber` correction are in [object-codec issue 81](https://github.com/link-foundation/lino-objects-codec/issues/81); its exact source body and probe remain in `experiments/issue-56/`.

A shared local adapter writes these rare Number values in exponent notation with explicit readable container markers. Ordinary values keep the upstream layout. HTTP replies still use Lino REST; its readable output receives the same correction. Portable fetch/sync, text-store records and recovery archives share this adapter, preserving numeric-looking string keys/values. Compact and binary typed encoding retain their existing paths.

The new regression fails against the old encoder and passes afterward. Ten focused transport tests pass with concurrency one and a 192 MiB heap, including a real small archive backup/restore and text-record round-trip. `data/lino-numbers-{before,after,upstream}.txt` preserves the observed failure, corrected checks and upstream reproduction. Full runtime and browser coverage remains in CI.

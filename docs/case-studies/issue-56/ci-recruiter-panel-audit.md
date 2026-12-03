# Recruiter panel fixture and dependency audit

## Published failures

The November 24 workflows tested `65d77811cfe7e41ac18022d09195eb79cd713158`. The Checks and release log reports two Prettier failures at lines 4094–4097. The scheduled security audit reports `js/bad-code-sanitization` in the delayed recruiter-panel fixture at lines 20709–20711. Each failure also failed its aggregate status job. [Checks and release](https://github.com/link-foundation/meta-sovereign/actions/runs/45390877550) · [Scheduled security audit](https://github.com/link-foundation/meta-sovereign/actions/runs/45390877571)

The fixture embedded serialized panel HTML and a delay inside a generated JavaScript expression. It now delivers the same markup as an inert HTML template. A fixed script reads the numeric delay and mounts the template content once. The existing delayed recruiter-panel browser case covers the same provider transition. A focused Playwright check observed zero early iframe requests, one request after the configured delay and one acknowledged close.

The December 3 workflows at `dfaa091ac129ba64e3c4257b8387cc7bcb12fa78` passed the formatting job and independently failed the npm audit. The Checks and release job log identifies five findings at lines 298–347. The scheduled audit reports the same dependency tree at lines 290–339. The runner's private dependency lock independently contained the vulnerable `command-stream` and `cross-spawn` versions. [Formatting job](https://github.com/link-foundation/meta-sovereign/actions/runs/47108654014/job/144261809147) · [Checks and release audit](https://github.com/link-foundation/meta-sovereign/actions/runs/47108654014/job/144261809434) · [Scheduled audit](https://github.com/link-foundation/meta-sovereign/actions/runs/47108654233/job/144261149048)

## Dependency verification

Run `npm audit --package-lock-only --audit-level=low` against the root lock and a copy of the runner lock named `package-lock.json`. The command reported five findings against the previous root lock and two against the previous runner lock. It reports zero for both refreshed locks. The updated root lock keeps `command-stream` on its patched 2.x release. It pins patched `cross-spawn`, Glob and Minimatch versions and upgrades the transitive `tar` used by the desktop packaging toolchain. The runner lock retains its pinned Bun and start-command versions and refreshes their affected transitive dependencies.

A clean lockfile install and 23 focused Node tests passed. The tests cover literal command arguments, release command failures, existing updater compatibility and pinned SSH runner preparation. The installed node-gyp also resolves the patched tar extraction API.

The preserved recovery commit `76346ada` was compared with the current branch. All 45 paths are present, including five files with identical content. The native About preparation is already integrated in `a795d6bc`, with later revisions covering durable cancellation and recovery. No older files were reapplied over those revisions.

# First-use managed browser preparation

The pinned desktop reference README promises automatic local dependencies on first launch. Its main process forks bundled provider code. Browser Commander resolves Chrome for Testing from Playwright's executable/cache locations; when absent, it requests a manual Playwright installation. Shipping provider packages alone therefore leaves an executable preparation gap.

Shared explicit browser launches now check the installed Playwright version's Chromium executable. A missing executable invokes that version's public CLI through the current runtime, with `ELECTRON_RUN_AS_NODE=1` for packaged Electron. The process works from a real temporary directory because an Electron `app.asar` directory cannot serve as a child working directory. It installs Chromium without the separate headless shell, progress output or removing other cached browsers. It does not invoke npx, install packages, run sudo or change system libraries.

The existing bounded command transport caps output at 64 KiB, enforces a five-minute installer deadline and waits for callback and child close, escalating termination after cancellation. Concurrent in-process callers share preparation; cancelling one leaves other owners intact, and cancelling the last waits for installer drainage. File/executable readback is required before launch. Failures permit a later explicit retry and expose a fixed recovery message without child diagnostics or private proxy values. `MS_BROWSER_PREPARATION_DEBUG=1` emits fixed phases only and is off by default.

Regular CV/assignment/jobs launches, persistent form sessions and managed auto-import launches use the shared preparation. Auto-import retains explicit executable/channel/CDP selections. Existing exact-target watcher connections never install a replacement browser. Assignment stop/deadline, form closure, manual login shutdown and auto-import stop/shutdown pass their owned signal into startup and await its completion. A stopped auto-import launch cannot overwrite the terminal state with a later preparation failure. Availability probes remain read-only.

Finite reproductions, without any network or real browser download:

```sh
node --max-old-space-size=384 --test --test-concurrency=1 --test-name-pattern='first launches prepare before opening' experiments/issue-56/browser-preparation-parent.mjs
node --max-old-space-size=384 --test --test-concurrency=1 experiments/issue-56/browser-preparation-owners-parent.mjs
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/browser-preparation.test.js js/tests/browser-preparation-owners.test.js
```

The exact published parent `af27bb6d591e0b8d0149750ae57e96eaf806c0b2` fails both preparation-order regressions and all six cancellation propagation regressions. Current code passes 18 focused checks, 92 existing compatibility checks, the three auto-import manager checks after the final helper extraction and the direct CV launch control. Local process tests use a tiny executable fixture and actually execute the installer process boundary. Ownership tests hold cancellation acknowledgement until explicit release. A caller that sees an executable appear while installation is still active also waits for installer closure.

One hosted Chromium shard additionally runs `browser-preparation-native.mjs` under Xvfb with an isolated, initially empty browser cache. The actual headed shared launcher must download its own executable, render a finite local data page, reuse the executable without changing its modification time, close the browser and remove its private profile. Logs and a screenshot are retained as browser artifacts. This cold-cache proof is CI-only; no real download is run locally. On exact source `b98098b7`, the [Chromium shard 1 job](https://github.com/link-foundation/meta-sovereign/actions/runs/44308710016/job/134820577461) passes. Its separate preparation receipt confirms all six assertions: executable initially absent, preparation by shared launch, headed mode, unchanged reuse, closed resources and no live provider. The actual [artifact](https://github.com/link-foundation/meta-sovereign/actions/runs/44308710016/artifacts/14430957990), complete job log and exact source snapshots are preserved in the independently hashed [hosted evidence](data/browser-preparation-hosted.tar.gz). All five packaged desktop build jobs also pass on this source; the complete Checks workflow is still pending at this evidence checkpoint.

![Actual headed first-use browser](../../screenshots/issue-56-browser-preparation-hosted.png)

The independently hashed [evidence archive](data/browser-preparation.tar.gz) preserves sources, exact-parent failures, focused results, reference material and static checks. The previous parent `431935dc` macOS binary timeout is also retained: job `134798721101`, log lines 7153–7155, ten-second deadline with the unchanged 101-description input. The separate binary-layout correction is `af27bb6d`; its complete exact-source hosted checks remain required.

VD01 still requires a complete hosted review on one passing revision.

## Verify the hosted cold browser receipt

The [Chromium shard on `acd6c6d0`](https://github.com/link-foundation/meta-sovereign/actions/runs/47477015700/job/145545633409#step:11:1)
started with an empty browser cache, launched the browser in a visible Xvfb
window, reused the prepared executable and closed its resources. Other shards
in the run reported the legacy contact parsing regression. The archive
preserves the successful preparation step and the workflow's failure status.
[Artifact](https://github.com/link-foundation/meta-sovereign/actions/runs/47477015700/artifacts/15915604372)
· [Evidence archive](data/managed-browser-hosted-acd6c6d0.tar.gz)
· [Entry hashes](data/managed-browser-hosted-acd6c6d0.tar.sha256.json).

Run `python3 experiments/issue-56/collect-managed-browser-hosted.py acd6c6d0`
from the repository root with the exported workflow and artifact metadata and
downloaded artifact ZIP in `ci-logs`. The collector verifies revision, job,
preparation step and artifact SHA-256 before preserving the receipt and the
exact source. A copied fixture rejects a changed workflow revision, a changed
artifact digest and a skipped preparation step.

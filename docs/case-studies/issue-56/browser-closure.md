# Persistent browser exit and native close-wait ownership

Checks run [44308710016](https://github.com/link-foundation/meta-sovereign/actions/runs/44308710016),
exact source `b98098b7d0b55d60557024eab21461068798641a`, fails WebKit shard 2,
job `134820577849`, in two places. The preserved 5,053-line log reports an
unhandled 30-second native window close wait at lines 2461–2480. Lines
4979–4987 report `ENOTEMPTY` removing a detached form's profile directory,
after its functional assertions have passed. The available watcher before/after
images and both scenario logs are retained in the evidence archive.

The installed browser-commander 0.34.1 persistent-session close sends the
browser close request and removes its session metadata without awaiting process
exit. A finite, private native Chromium probe observes Close returning before
exit; the process exits 476 ms later. Two new regressions fail against the
exact published `3ca58536` wrapper, with five independent controls passing:

```sh
node --max-old-space-size=384 --test --test-concurrency=1 experiments/issue-56/persistent-close-parent.mjs
```

The shared persistent wrapper now captures its SDK-validated process owner
before metadata removal and waits for actual exit after the close request.
Fresh sessions use the owned child handle; reattached sessions validate the
saved profile, endpoint and PID, then use read-only process-existence probes.
The wrapper never signals a saved PID. Repeated Close shares the same result;
failed target initialization and refused close requests also drain their known
owner. A still-live process produces an explicit refusal after a finite
five-second drainage budget. Detached ownership remains unchanged. Default-off
`MS_BROWSER_LIFECYCLE_DEBUG=1` emits fixed lifecycle events without paths or
credentials.

The native probe reattaches to its own persistent Chromium session and verifies
the actual original child has exited when Close returns. It passes, observing
340 ms between the close request and exit (an earlier run observed 517 ms).
This establishes the premature
acknowledgement boundary; it does not identify the exact late writer in the
hosted `ENOTEMPTY` event. Fresh hosted validation remains necessary.

The deferred-question helper previously left a close promise unobserved while
awaiting the Save click. A finite reproduction of those exact three published
statements fails one check with two controls passing and records the unhandled
rejection. The corrected helper observes both operations immediately, drains
both, and retains the action refusal before the close refusal. It never retries
the click or changes its native deadline. Failure screenshots and bounded,
failure-only control/response diagnostics are enabled in hosted CI. No question
text or credential is logged.

The original deferred-question scenario passes in an isolated WebKit run with
one saved question associated with its vacancy, the actual letter preserved,
an empty worker queue, zero submissions and all owned browsers closed. Its
underlying hosted Save/close timing failure remains unexplained. The new promise
ownership check prevents that failure from escaping the scenario's cleanup and
diagnostics; it is not evidence of a production question-saving fix.

All 26 focused process, close-wait, browser-preparation and watcher checks pass.
An independent Playwright MCP check saves and reloads the shared deferred
question controls at desktop and phone widths, with no overflow, zero provider
browser opens and its isolated server/browser closed. Its
[desktop](../../screenshots/issue-56-browser-closure/mcp-desktop.png) and
[phone](../../screenshots/issue-56-browser-closure/mcp-phone.png) renders show
settings recovery, not an active provider window closing. The initial MCP VM
import refusal is preserved separately; it created no fixture.

The [source-bound archive](data/browser-closure.tar.gz) and
[hash manifest](data/browser-closure.tar.sha256.json) retain the complete failed
job, SDK source, exact parent wrapper, focused controls, native observations and
independent UI evidence. Scoped static checks pass; full platform, duplication
and browser matrices remain in hosted CI. No inventory criterion is accepted
by this correction: **88 verified / 30 unfinished** remains unchanged in
[PR #57](https://github.com/link-foundation/meta-sovereign/pull/57).

## Inherit the browser's default idle timeout

The HeadHunter CV editor and LinkedIn experience readers request a persistent
browser without an explicit idle timeout. In `b697b1f8`, the shared launcher
supplied `idleTimeoutMs: undefined`. Browser-commander spread the supplied
property over its 30-minute default, then rejected the resulting value at
startup. The native regression fails with `RangeError: idleTimeoutMs must be
positive` before launching Chromium.

```sh
node experiments/issue-56/persistent-close-probe.mjs --default-idle --reuse
node experiments/issue-56/persistent-close-probe.mjs --reuse
```

The launcher now leaves the SDK setting absent when the caller provides no
timeout and forwards explicit values. The native probe verifies the 30-minute
default, an explicit fixture timeout, reattachment to the same target with its
original DOM, and actual process exit when Close returns. Both runs use an
isolated Chromium profile with fixture HTML. The focused run passes 31 Node
checks and eight each on Deno and Bun. [Reproduction and verification logs](data/persistent-default-idle.tar.gz)

HH01 still requires retention controls for the Jobs workflows and
authenticated acceptance. Provider-authenticated CV reading and editing remain
open under the corresponding HeadHunter and LinkedIn criteria.

## Report the retained browser's actual visibility

On `2b96c3ca`, a persistent Chromium tab reopened with the opposite
visibility setting reported that new setting. The same browser and tab were
still running in their original mode. This let Forms offer Focus for a
headless browser and hide Focus for a visible one. HeadHunter CV login also
used the reported mode when deciding whether to wait for the owner.

```sh
node experiments/issue-56/persistent-browser-visibility.mjs --headless
xvfb-run -a node experiments/issue-56/persistent-browser-visibility.mjs
```

The shared launcher reads the native Chromium mode through CDP on reattachment.
When the requested mode differs, the policy receipt records the effective mode,
the original request and the `retained` scope. A retained browser preserves
the owner's open tab. Closing it and reopening the workflow applies the saved
preference on the next launch.

Both native runs preserved the tab ID and its fixture DOM across detach and
reattachment. The logs show the requested mode, the native mode and the mode
reported to the workflow. The focused run passes 20 Node checks and nine each
on Deno and Bun. The headed and headless regression also runs in hosted
Chromium shard 1. [Reproduction and verification logs](data/persistent-visibility.tar.gz)

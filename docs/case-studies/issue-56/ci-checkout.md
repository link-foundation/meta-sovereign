# Retain the runtime deadline while avoiding unused history blobs

## Keep the DOCX credential-refusal fixture compatible with Secretlint

[Lint and Format Check](https://github.com/link-foundation/meta-sovereign/actions/runs/47361965752/job/145142420218)
tested `7d74228e` on December 4, 2026. ESLint and Prettier passed (lines
1054 and 1068). Secretlint's BasicAuth rule matched the synthetic URL in
`js/tests/assignment-pdf.test.js:223` (job log lines 22993–22998).
The refusal test now assigns placeholder username and password values using
the URL API. The resulting document relationship still carries credentials
and the reader still refuses it before navigating. The scoped Secretlint
check and the focused document refusal test both passed.

[PR #57](https://github.com/link-foundation/meta-sovereign/pull/57) remains a draft.
This change addresses a current-head CI cancellation; all 60 unchecked inventory
criteria and exact-head hosted verification remain required.

Run 43752266837 tested commit `3659e48941ef520bcc06298a15c05bbbf3a1b80b`,
created 2026-11-15 19:24:40 UTC. Its macOS Node shard 2/8 reached the ten-minute
job deadline. The complete job log, preserved in the archive below, shows
checkout taking 2 minutes 20 seconds. Tests began 6 minutes 27 seconds after job
startup (line 481), leaving only 3 minutes 40 seconds for the shard. Tests were
still passing when the runner cancelled them (line 1590). No failed assertion
precedes that cancellation. Cold setup consumed the budget; this evidence does
not establish a test deadlock or a passing cancelled shard.

The runtime test checkout now requests `filter: blob:none` and retains
`fetch-depth: 0`. The pinned checkout action documents both inputs. Git retains
the entire commit graph and obtains the checked-out tree's blobs on demand,
without fetching every historical screenshot and evidence bundle. Fresh-base
merge simulation, the ten-minute deadline, every runtime/OS shard, failure
propagation and the complete test registry remain in place.

The configuration regression fails against the parent workflow because the
filter is absent. A finite fixture creates eight 64 KiB historical blobs, clones
with the actual filter, compares the full commit count and merge base, runs the
repository's fresh-base merge script and verifies both branches' files. At
least seven old blobs remain absent after the merge; reading a historical file
then lazily fetches its exact bytes. The fixture removes its temporary directory
and never opens an application store.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 \
  js/tests/ci-filtered-checkout.test.js js/tests/ci-node-shards.test.js
bun test js/tests/ci-filtered-checkout.test.js
DENO_JOBS=1 deno test --allow-all js/tests/ci-filtered-checkout.test.js
```

Four focused Node checks and two checks each under Bun and Deno pass. The
existing shard checks use six tiny fixture files, including a deliberately
failing case; no full local runtime matrix runs. Formatting, lint and diff
checks pass. Hosted acceptance remains pending for the resulting commit.

The [archive](data/ci-checkout.tar.gz) and
[manifest](data/ci-checkout.tar.sha256.json) retain exact-parent workflow bytes,
the failing regression, current focused results, the complete cancellation log,
job metadata and pinned checkout input documentation. This change does not claim
that the separately observed WebKit vacancy-selection failure is resolved.

## Retry a transient latest-base fetch

The [WebKit shard 8 job](https://github.com/link-foundation/meta-sovereign/actions/runs/47333548142/job/145046192909)
for `a39bec88` retried its checkout after curl 56 and an early EOF at log lines
115–123. Checkout then succeeded. At lines 431–436 a separate fetch of the
latest base stopped the job with exit 128 because the runner could not resolve
`github.com`. This was before browser assertions started.

The shared fresh-merge script now allows two short retries for recognized
transport errors. An exhausted retry or missing branch still stops validation
with the Git exit code. The merge preview is used only after a successful
latest-base fetch. The job deadlines and browser scenarios remain the same.

```sh
bash -n js/scripts/simulate-fresh-merge.sh
node --test --test-concurrency=1 js/tests/ci-filtered-checkout.test.js js/tests/ci-cache-policy.test.js
```

The finite fixture emits the same DNS error once for the successful retry,
through all attempts for the outage case, and once for a missing base ref.
The parent fails the first check with 128. All six focused tests pass with
the retry, including the real local sparse fetch and merge.

## Skip historical blobs for browser jobs

The same WebKit job spent about eleven minutes in the initial checkout and
its retry. Its full-history fetch transferred historical file contents.
The browser job now uses checkout's `blob:none` filter, as the runtime job
already does. It still checks out every current file. The browser fixtures
include a tracked image under `docs/screenshots`.

The focused workflow assertion fails on the previous browser job. A bounded
local Git repository verifies that the filtered browser checkout retains a
merge base and the current fixture files, while leaving an older blob
unfetched. The local runtime sparse-checkout and fresh-base checks also run
against the same fixture.

The pinned [checkout action source](https://github.com/actions/checkout/blob/v7.0.1/src/git-source-provider.ts)
passes the explicit filter to Git and checks out the selected ref.

The [job log archive](data/ci-browser-and-docs-december-4.tar.gz) and its
[hash manifest](data/ci-browser-and-docs-december-4.tar.sha256.json) preserve
the checkout failure, the adjacent successful Forms job and the following
documentation check. The documentation gate reported 2,509 lines in
`PLAN.md` at log lines 249–253. Its recent CV checklists are now in the
[CV verification plan](cv-verification-plan.md), and both mandatory
documentation scripts pass locally.

## Load the retry fixture inside Bash

The [Windows Bun job](https://github.com/link-foundation/meta-sovereign/actions/runs/47340025747/job/145069577807)
on `80d6349a` reached the retry test and failed before its simulated fetch.
Log lines 9090–9113 show that `git config` reached the real Git executable
outside a repository and returned 128. The test had used Windows path
separators to expose extensionless shell shims through `PATH`.

The test now loads its Git and sleep functions through Bash's startup file.
It continues to exercise the production script with successful recovery,
exhausted transport attempts, and a missing base ref. The Node and Bun
fixture runs exercise the same functions. Hosted Windows verification
remains pending.

The [next documentation job](https://github.com/link-foundation/meta-sovereign/actions/runs/47343256241/job/145078631040)
passes on `f2c507fe`. Its independent
[lint and format job](https://github.com/link-foundation/meta-sovereign/actions/runs/47343256241/job/145078630867)
passed the ESLint stage with warnings and stopped in Prettier. Log lines
1055–1057 identify the new entry in `reference-feature-inventory.md`.
The inventory is formatted with the repository's Prettier version.

The [job logs and focused results](data/ci-windows-bun-and-format.tar.gz)
and their [hash manifest](data/ci-windows-bun-and-format.tar.sha256.json)
also capture the successful WebKit shard 8 on `80d6349a`.

## Diagnose the application selection timeout

[WebKit shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47340025747/job/145069576684)
on `80d6349a` timed out after clicking Collect in the native application
search-route scenario. Log lines 1004–1028 show the ten-second wait for the
empty application receipt, before the test chose either application route.
Both application routes and the delivered return passed in a focused Linux
WebKit rerun. The cause of the macOS timeout remains unconfirmed.

On selection failure, the shared browser fixture now reports the stage,
HTTP progress for the three exact fixture operation paths, DOM marker
counts and the number of open fixture browser sessions. It records no
request bodies, query values, page text or provider data. Successful
selection stays silent and the fixture removes its listeners in both cases.
The existing assertion still fails at the same deadline.

Run the [focused experiment](../../../experiments/issue-56/application-selection-diagnostic.mjs)
with `RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node experiments/issue-56/application-selection-diagnostic.mjs`.
A local 503 after a successful search reported the collection failure
without showing an application status request. Removing the synthetic
failure restored selection without emitting another diagnostic. The
[archive](data/ci-application-selection.tar.gz) and
[hash manifest](data/ci-application-selection.tar.sha256.json) preserve
the hosted log and both local reproductions.

## Windows durability timing on `270ddc1e`

[Windows Node shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145093001040)
reported three LinkedIn exports still reading after the fixture's three-second
deadline at log lines 26178–26203. The VK desktop and friends restart tests hit
their ten-second limits at lines 26205–26211. A sequential reproduction on the
same runner also timed out in the managed atomic receive, both durable sync
reconciliation paths, and VK desktop at lines 26353–26368.

The failure-only filesystem artifact captured 113 completed flush operations
over the traced fixtures. They took 43.33 seconds in total and the longest was
1.4076 seconds. The five traces, job output, and a path-free timing summary
are in [the evidence archive](data/ci-windows-durability-270ddc1e.tar.gz).
The serial reproduction and completed slow calls distinguish disk latency from
an unresolved asynchronous operation. The affected tests retain bounded
Windows-specific deadlines and the same durability assertions on all platforms.

[Windows Deno shard 2](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145093000984)
reported one missing positive rejection receipt at lines 24879–24885.
That log cannot distinguish slow receipt persistence from a refusal. The
reopen fixture now reports observed phase, state, reason, outbox status, and
ownership if its finite wait expires, while it keeps checking the durable
positive or unknown result. The [Windows Bun job](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145093000857)
passed with the Bash startup-hook fixture.

## Split vacancy browser scenarios at their existing deadline

[WebKit shard 7](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145092999424)
on `270ddc1e` passed three vacancy discovery scenarios in 46.8, 40.9 and 37.6
seconds (log lines 955–970). It entered salary-ladder verification before the
180-second subprocess deadline and exited with `ETIMEDOUT` (lines 972–981).
The runner now registers the three discovery scenarios, the discovery settings
and latest-résumé scenarios, and the one-step suggestions scenario as three
independently sharded groups. The subprocess deadline is unchanged. The
[full shard log](data/ci-webkit-vacancy-group-270ddc1e.tar.gz) retains all timings.

[WebKit shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145092999698)
passed on the same head. The [Windows Bun fresh-merge fixture](https://github.com/link-foundation/meta-sovereign/actions/runs/47345822003/job/145093000857)
passed at lines 9089–9090.

## Preserve the browser partition and lint the notice fixture

On `22efa621`, the [workflow contract job](https://github.com/link-foundation/meta-sovereign/actions/runs/47354299069/job/145115248786)
still expected every vacancy discovery scenario in the original groups.
Lines 664–695 show the failed salary-ladder membership assertion. The contract
now checks all seven vacancy groups individually, including the latest-résumé
and suggested-batch scenarios, with the same four-scenario group maximum.

The [lint job](https://github.com/link-foundation/meta-sovereign/actions/runs/47354299069/job/145115248568)
reported two undeclared `performance` references and one diagnostic-string
format issue at lines 570–573. The Windows notice fixture now uses
`globalThis.performance` and a template string, retaining its original timing
and failure detail. The [archive](data/ci-suggestions-contract-22efa621.tar.gz)
preserves both full job logs and the targeted local results.

## Verify the unavailable capability and the supported terminal signal

On `f8a430ad`, [Linux Node](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124677082)
and [Windows Node shard 2](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124678218)
failed the same full capability comparison. Linux log lines 10084–10109 and
Windows lines 22282–22307 show the additional `suggestedApplications: false`
field. The fixture now checks that unavailable capability explicitly. Its
previous assertion reproduces the failure locally.

The same capability assertion also failed in
[Windows Bun](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124676294)
at lines 67911–67996,
[Windows Deno shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124677982)
at lines 27180–27206, and
[Linux Deno shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124678469)
at lines 4880–4901.

[Windows Deno shard 1](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124677776)
timed out at lines 24885 and 24895 during the two synthetic `SIGTERM` checks.
Deno's Windows signal handling supports `SIGINT` for Ctrl+C and excludes
`SIGTERM`. The two tests now emit `SIGINT` on Windows and `SIGTERM` on POSIX
and immediately assert that a listener received the event. They still check
drain completion, the terminal receipt and that discovery cannot dispatch an
application after cancellation. Their five-second timeout is unchanged.
[Deno signal reference](https://docs.deno.com/api/deno/~/Deno.addSignalListener)

The focused vacancy and CLI tests pass 19 cases each in Node and Deno on Linux.
The Windows result still requires an exact successor workflow. The
[archive](data/ci-suggestions-signals-f8a430ad.tar.gz) and
[hash manifest](data/ci-suggestions-signals-f8a430ad.tar.sha256.json) preserve
the six full hosted logs, the local failure and the successful checks.

[Linux Bun](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124678393)
at lines 738–829 and
[macOS Node shard 5](https://github.com/link-foundation/meta-sovereign/actions/runs/47355824069/job/145124676122)
at lines 8970–8996 also show the missing capability field. The assertion change
applies to the same test across all platforms. Both additional full logs are
preserved in the [follow-up archive](data/ci-suggestions-signals-f8a430ad-follow-up.tar.gz)
with their [file hashes](data/ci-suggestions-signals-f8a430ad-follow-up.tar.sha256.json).

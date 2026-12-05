# Pacing feedback at native action guards

The first saved-pacing unit (`9a78b6d9`) observes outcomes during explicit page
inspection. A native CAPTCHA or positive delivery can also arrive after that
inspection, immediately before a confirmed action. The existing action guard
correctly refuses the changed page, but the pacing record previously missed the
outcome until another explicit read. This loses feedback when the worker closes
at the refusal.

The guard now offers the same fresh, bound native snapshot to the shared pacing
observer after daily-limit handling and before its unchanged page comparison.
It does not replace the frozen review page, authorize a changed action or read
CAPTCHA content. The existing acknowledged feedback record deduplicates the
later explicit inspection. A simultaneous daily limit retains priority and adds
neither challenge nor delivery pacing feedback. Failed persistence still refuses
before dispatch.

`PYTHONDONTWRITEBYTECODE=1 python3 experiments/issue-56/application-pacing-guard-check.py`
retains exact-parent service and native-browser failures, focused checks and the
native result, restores the built fixture bundle and drains owned resources.
The regression changes native state between initial inspection and an attempted
entry, verifies refusal with zero entry/send clicks, then confirms one saved
feedback observation and no recount on the next read. The native CAPTCHA value
has a throwing getter so an accidental value read fails the scenario.

Pacing now has its own mandatory browser entry, containing the settings/expiry
scenario and the fresh-guard scenario. The existing worker-policy scenario is
restored unchanged. Every original scenario remains registered exactly once in
both engines and all four shards; the existing 180-second group and 35-minute
job deadlines remain. This keeps the roughly one-minute new settings flow from
consuming the original four-scenario draft group's budget.

The first local native attempt used the repository's unchanged bundle and
correctly reported the absent control. The repeat builds the isolated fixture
before running and restores it afterward. This development failure is retained
separately from the actual-parent guard failures.

Focused Node 40 and Deno 35 checks pass, including the existing daily-limit
cases and browser registration checks. Both native Chromium pacing scenarios
pass: the settings/expiry flow takes 68 seconds and fresh native guard feedback
14 seconds. No late-guard entry or Send is issued. Scoped formatting, strict lint,
secret scanning, whitespace and the unchanged duplication gate pass. Source,
exact-parent failures and logs are retained in `data/application-pacing-guard.tar.gz`
with a SHA-256 manifest. Exact-head hosted runtime/browser matrices remain required. This correction
establishes neither full paced batches nor authenticated provider parity. All 81
original incomplete inventory rows remain required; work continues in
[PR #57](https://github.com/link-foundation/meta-sovereign/pull/57), draft and unmerged.

## Trace the second application open after pacing expires

[Chromium shard 6](https://github.com/link-foundation/meta-sovereign/actions/runs/47392656766/job/145257446621)
on `6e5c24b0` failed at `e2e-application-pacing.mjs:135`. The workspace
showed the saved pace as ready. It sent the second open with the expected
adaptive interval and résumé settings, then showed an interrupted application
with an unconfirmed action. All seven owned fixture browsers were closed.
Hosted log lines 1276–1297 preserve both requests and the readiness timeout.
The [source-bound archive](data/application-pacing-second-open.tar.gz)
includes the raw job log, scenario log and shard summary.

The isolated Chromium repeat passed both scenarios. It saw the acknowledged
manual fixture send and no automatic sends. The failures could occur before
or during the second native document read, or during its acknowledgement.
The hosted artifact does not distinguish these stages.

The next mandatory repeat records the open request outcome, its elapsed time,
and bounded native navigation timings. With existing application tracing
enabled, it also records whether opening failed on a timeout, cancellation
or another error, with a restricted code field. The failure injection checks
this event, the durable interrupted receipt and closure. It uses no provider
account and keeps private error messages out of the trace. Native and fixture
deadlines are unchanged. Fixing, reproducing and verifying the hosted failure
remain open.

### Reject a failed navigation before inspecting the existing document

Browser Commander can return an unsuccessful navigation result without
throwing. In a focused regression an application open returned success
after inspecting the existing vacancy document even though the navigation
reported that no new document loaded. The workflow now records an
interrupted receipt with `jobs-application-navigation` and releases the
browser before reading the existing document. A loaded verification page
still reaches manual review when its address differs from the requested
vacancy.

Run `node --test --test-name-pattern 'unsuccessful application navigation|loaded application verification' js/tests/job-application-pacing.test.js`.
The original open returned a result in the unsuccessful-navigation case.
The corrected check verifies zero inspections, an inactive interrupted
receipt and browser closure. The verification control checks that the live
window remains available and that no application action was dispatched.
The [checksummed evidence](data/application-navigation.tar.gz) includes
54 focused Node checks, 16 each on Deno and Bun, and both native Chromium
pacing scenarios. The native run observed one owner-authorized fixture
delivery, zero automatic sends and closure of every owned browser.
This reproduces a separate opening failure. The earlier hosted interruption
still requires evidence identifying its cause.

### The hosted second request was rejected before opening a browser

On `f38c3859`, the [hosted Chromium request trace](https://github.com/link-foundation/meta-sovereign/actions/runs/47437405835/job/145446122557#step:14:1)
recorded HTTP 200 after 6,426 ms for the first application open and HTTP 400
after 6 ms for the second. Its seven existing fixture browsers were closed.
The [previous hosted Chromium run](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530262)
recorded the same sequence in 6,473 ms and 12 ms. Both second requests
carried adaptive pacing and the expected résumé-language setting. The
browser-facing unconfirmed message can follow any HTTP refusal. The trace
decoded the refusal but retained only `jobs-` error codes, so the precise
cause is still unknown.

The opt-in trace now recognizes the server's request-body and store codes.
It records a fixed marker for other decoded refusals and keeps response
messages out of the evidence. The focused Linux WebKit run on Playwright
1.65.2 passed the four-locale settings and expiry flow in 79.5 seconds,
with one owner-authorized fixture delivery, zero automatic sends and all
browsers closed. A new hosted trace is still required if the refusal recurs.

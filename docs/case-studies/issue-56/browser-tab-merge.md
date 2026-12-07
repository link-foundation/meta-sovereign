# Automatic convergence between editable browser tabs

[PR #57](https://github.com/link-foundation/meta-sovereign/pull/57) remains draft
and unmerged. The earlier snapshot-ownership fix prevented silent data loss,
but the production browser opening still rejected a second tab's ordinary
write and left already open tabs stale. Exact published parent `1e902295`
reproduces `indexedDB: both editable tabs must save`: one tab succeeds while
the other returns `STORE_SNAPSHOT_CHANGED`. Its unsaved owner copy survives.
Run the unchanged positive browser probe with
`RUN_BROWSER_E2E=1 E2E_BROWSER=webkit SNAPSHOT_BEFORE=1e902295 node js/tests/e2e-browser-merge.mjs`.

Production browser boot now uses a shared opening helper: migrate first, then
enable coordinated causal snapshots and the existing fresh-actor wrapper.
The primitive store still refuses stale roots. IndexedDB transactions and
localStorage Web Locks retain their atomic compare-and-replace checks. A
conflict loads the committed root and merges public records with the existing
register, including payload-free deletion clocks. Saves retry at most eight
times. A competing migration boot may reopen its completed root at most three
times before refusing; no owner edits exist during that retry.

Private records use baseline comparisons within their account's root.
Independent changes survive; conflicting credentials refuse without changing
the saved root. Schema mismatches, malformed roots and noncausal physical
public removals also refuse. Quota errors retain owner memory without a false
save acknowledgement. Public edits admitted during an asynchronous refresh
or by a subscriber during merged admission retain their new payloads/clocks.
No incoming snapshot invents an owner assignment.

Root-scoped BroadcastChannel invalidations contain only `changed: true`.
Storage events and returning-page events recover missed invalidations without
snapshot polling. Disabled messaging cannot turn a successful durable write
into a rejected receipt. Extra account roots remain isolated. Abort/close
detaches watchers; close also drains issued work. One draft regression caught
close resolving while a running refresh's subscriber write remained pending.
The retained failing log reports `true !== false`; close now waits for the
queue to remain unchanged after its awaited tail.

Verification uses twelve finite merge tests, 23 existing snapshot conflict/save
checks and four browser registry checks (39 total), with concurrency one and
small local inputs. Native WebKit exercises two real tabs over both IndexedDB
and localStorage: both writes save, open peers refresh, concurrent edits and
children converge, deletion propagates, private local values refresh and a
reload retains the committed result. An independent Playwright MCP probe
reproduces the parent refusal for both drivers, then verifies two actual tabs,
live remote visibility, deletion and separate account roots. Its browser and
owned fixture are closed afterward. These are storage changes without a
visual product layout change.

The unchanged 6.5% duplication gate passes without new exclusions. The
[archive](data/browser-tab-merge.tar.gz) and
[manifest](data/browser-tab-merge.tar.sha256.json) retain source snapshots,
the parent failure, draft drain failure, final focused/native/MCP checks and
validation logs. Full runtime/browser matrices and exact published-head CI
remain required. This unit does not complete provider parity, full reply-cache
ownership, remaining data-placement behavior or any other unchecked original
issue requirement. See [browser storage](../../BROWSER-STORAGE.md) for limits
and lifecycle behavior.

## Receive the storage write before the next Web Lock holder

The same native WebKit test failed on two published revisions. The
`d02430d0` run passed startup and IndexedDB convergence. After both
localStorage tabs reported saving, tab 0 did not see tab 1's record.
The failed check is in the hosted log at line 2848. An earlier run failed at
line 2842 of the same test. [December 7 failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47748866878/job/146429910167#step:14:2848) ·
[December 6 failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47708956733/job/146274823582#step:14:2842)

The [finite reproduction](../../../experiments/issue-56/browser-local-storage-locks.mjs)
warms the storage cache in two tabs, queues the second tab for the same lock,
and then lets the first tab write and release. Within the first two trials
without a storage query, the second tab acquired the lock and read `null`
where `first` was expected.
The two tabs use a loopback fixture and one key per trial.

WebKit's `StorageAreaMap` writes its web process cache and sends `SetItem`
asynchronously to the storage process. `RemoteWebLockRegistry` releases the
lock through the UI process. The lock grant can arrive while a different
process's storage cache still reflects the old value. The read-only
`StorageManager.persisted()` query and `SetItem` run on the same storage
queue. [Write implementation](https://github.com/WebKit/WebKit/blob/6ad42145f4d1af02ba8426d451818c5d9af1f96b/Source/WebKit/WebProcess/WebStorage/StorageAreaMap.cpp#L82-L112) ·
[Lock release](https://github.com/WebKit/WebKit/blob/6ad42145f4d1af02ba8426d451818c5d9af1f96b/Source/WebKit/WebProcess/WebCoreSupport/RemoteWebLockRegistry.cpp#L62-L82) ·
[Storage status](https://github.com/WebKit/WebKit/blob/6ad42145f4d1af02ba8426d451818c5d9af1f96b/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp#L892-L898) ·
[SetItem receiver](https://github.com/WebKit/WebKit/blob/6ad42145f4d1af02ba8426d451818c5d9af1f96b/Source/WebKit/NetworkProcess/storage/NetworkStorageManager.cpp#L2046-L2066)

The driver now waits for the storage query before comparing the revision and
again before acknowledging the write and releasing the lock. A different or
unreadable result keeps the owner's pending copy and returns
`STORE_SNAPSHOT_UNCONFIRMED`. The app uses the query to order storage messages.
The browser's eviction policy, retry budget and lock queue deadline stay the
same. `BROWSER_MERGE_TRACE=1` adds per-tab visibility and error codes on a
failed merge fixture assertion.

In matching WebKit 27.2 on Ubuntu 26.04, all eight trials using
`BROWSER_STORAGE_BARRIER=storage` saw the first write. Web Locks query
variants also passed the finite probe, but communicate with the UI process.
An iframe timing variant failed on its third trial. The two new driver
regressions on the old code recorded missing rejections. On the fix, they
cover receiving a peer commit before comparing and refusing an unconfirmed
write. All 30 focused tests pass in each of Node, Deno and Bun. The native
WebKit and Chromium fixtures verify pending edits, convergence and reload on
both storage backends. Independent Playwright MCP verification opened two
localStorage tabs, saved concurrently and read both committed records from
both tabs.

The [verification archive](data/webkit-local-storage-handoff.tar.gz) and
[manifest](data/webkit-local-storage-handoff.tar.sha256.json) retain the
hosted failure excerpts, the before and after probes and the focused logs.
Hosted verification of the fix is tracked on [PR #57](https://github.com/link-foundation/meta-sovereign/pull/57).

### Verification checklist

- [x] Preserve both hosted failures and reproduce a stale cache under the
      next native Web Lock holder after a completed peer write.
- [x] Compare the revision and confirm write readback under the same lock,
      with a storage-process round trip on both sides. Verify the two
      exact-parent regressions and two-tab WebKit fixtures.
- [ ] Verify the published revision in CI.

The documentation job on `bf13623d` also found that the new checklist took
the top-level plan to 2,504 lines. Running `bash js/scripts/check-doc-line-limits.sh`
reproduced the failure locally. The checklist now lives here, and the same
check accepts the 2,499-line plan. [Hosted log](https://github.com/link-foundation/meta-sovereign/actions/runs/47766024666/job/146455462470#step:3:251)

### Reproduction commands

```sh
node experiments/issue-56/browser-local-storage-locks.mjs
BROWSER_STORAGE_BARRIER=storage node experiments/issue-56/browser-local-storage-locks.mjs
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node js/tests/e2e-browser-merge.mjs
```

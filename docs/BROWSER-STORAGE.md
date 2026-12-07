# Browser tab persistence

The app opens its account's local store through `openCausalBrowserStore`.
It migrates the stored data before enabling tab coordination. Public records
use the same causal merge as device synchronization, including deletion clocks
that prevent an old tab from restoring deleted payloads. Each opening has its
own writer identity. Concurrent public edits converge by the existing register
ordering; child memberships are combined.

IndexedDB compares and replaces each root in one native transaction.
The localStorage fallback requires Web Locks. A stale root is re-read and
merged before another atomic comparison, with at most eight save attempts.
Each lock request queues behind an active save and cancels after two seconds
if it has not acquired the lock. With the lock held, a read-only storage
request, where supported, receives pending changes before the revision
comparison. A second request and readback check the new value before releasing
the lock. This accounts for WebKit delivering localStorage changes and Web
Locks grants through separate processes. The browser manages on-disk flushing.
Unavailable coordination, incompatible schemas, conflicting private edits and
noncausal physical public removals refuse the write. A failed save retains
the owner's visible memory state and rejects its promise. A failed readback
reports an unconfirmed save. Check the saved data before retrying.

Private records remain inside the same account's persistence root. Independent
private additions and deletions refresh other tabs of that account. Concurrent
different edits of the same private value refuse rather than selecting a
credential by an invented timestamp. Other account roots remain separate.

BroadcastChannel messages contain only `{ changed: true }`, without records,
credentials or message bodies. Receivers re-read their own root. localStorage
also observes native storage events. Pages re-read on focus, pageshow and
visibility changes to recover missed notifications after suspension. If
BroadcastChannel is unavailable, IndexedDB tabs catch up on those page events
or an explicit `refresh()`; automatic save-time merging still uses the same
atomic revision checks. There is no full-snapshot polling loop.

`close()` detaches notifications and drains already issued saves/refreshes,
including writes admitted by their subscribers. The app also detaches on
its page lifetime signal. Optional `onError` callbacks report background
refresh refusals; production browser debug logging records only error codes.
An optional `onEvent` callback on the opening helper reports migration refusal
attempts and error codes; it is disabled by default and carries no records.
Plain `createBrowserStore` remains available for primitive stores, migration
and fixtures, with its original stale-root refusal. It does not implicitly
enable causal merging before a caller has completed migration.

The [case study](case-studies/issue-56/browser-tab-merge.md) records exact-parent,
focused and native-browser verification. This local tab coordination does not
establish delivery to an external provider or synchronization with a device
that has no reachable transport.
The [startup follow-up](case-studies/issue-56/browser-boot-queue.md) retains the
hosted Chromium failure, exact-parent regression and bounded lock-wait checks.
The [WebKit storage follow-up](case-studies/issue-56/browser-tab-merge.md#receive-the-storage-write-before-the-next-web-lock-holder)
records the two-tab handoff failure, storage process evidence and verification.

The account-scoped reply model has a separate ownership rule. Its learned
counts remain one complete snapshot; editable-record causal merging would
count some replies twice. Admissions, explicit flushes and scheduled saves
share one serial lane. Only offsets within the same opaque server build can
be ordered. A stale tab adopts the newer committed model; replacing a
different build requires a fresh server request that observed that root.
Invalid snapshots and noncontiguous deltas refuse without replacing the
current model. Failed chunked loads preserve the prior model and owner IDs.

Reply roots use the same payload-free invalidations and account isolation.
Offline reload reads their committed model. A fetch does not hold the save
lane; a root change invalidates a late response based on the older version.
`flush()` rejects persistence failures while keeping the usable memory copy;
`persistence()` exposes only dirty/closed state and an error code. Explicit
flush retries retained state. `close()` cancels idle saves, nudges and fetch
admission, detaches listeners and waits for issued saves. The browser client
ties this lifetime to its page and keeps optional diagnostics content-free.
Legacy custom drivers without revision support receive serial saves but
cannot provide cross-tab atomic ownership. See the
[reply-cache evidence](case-studies/issue-56/reply-cache-ownership.md).

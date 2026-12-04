# Keep the HeadHunter search browser open between searches

The pinned HeadHunter reference retains a search browser only on request. Its
search uses the remembered account profile and tab, with a default idle timeout of
30 minutes. Before this change, Meta Sovereign preserved profile cookies between
searches and closed the browser after each read. A second search always needed a
new browser.

The Search action now accepts an explicit retention setting through the CV view,
CLI and both Lino encodings. The CLI flags are `--keep-browser-open`,
`--browser-idle-timeout=30` and `--no-single-tab`. The idle timeout is 1–1,440
minutes. The account slot owns a profile lease while a controller is active.
A successful search detaches its controller and the browser-commander watchdog
enforces the idle limit. The next search can reconnect to the same window and
tab. Its receipt reports the browser's actual visibility and the timeout applied
to the slot.

In single-tab mode, existing blank and validated HeadHunter search tabs can be
closed before the search begins. Tabs outside that scope are preserved. When the
remembered tab has since navigated outside search, the application refuses the
operation and keeps that tab open for the owner. The owner can return it to
search, or choose another slot. A search running with retention off closes the
browser after a successful read.

## Reproduce the change

Run `node experiments/issue-56/search-retention-native.mjs` with the installed
Playwright Chromium. Set `E2E_EXECUTABLE_PATH` to use another installed Chromium.
The experiment uses a temporary account profile and serves provider documents
through intercepted browser routes. The parent fails with a missing retained
receipt after its successful first search. The updated experiment verifies the
same native process and tab, an applied one-minute idle limit, a protected owner
tab, the multi-tab opt-out, closure of an extra blank tab, and explicit return to
the default close-after-read behavior.

Playwright MCP exercised the packaged CV view against the native fixture. An
out-of-range value disabled Search. Two successful requests reused one native
tab and left a one-minute idle receipt. The settings survived reload. The
watchdog subsequently removed the session metadata and closed the local debugger
without another request.

[Before](data/search-retention-before.png) · [After](data/search-retention-after.png) ·
[Checksummed logs](data/search-retention.tar.gz)

A lockfile can be temporarily empty while its creator writes the process ID.
The focused regression held an empty lock through the existing retry budget.
The old acquisition code returned a lease anyway, allowing a second operation
to enter the same profile. Acquisition now requires a successful exclusive
file open. An exhausted retry returns `STORE_LOCKED`, preserves the first
owner's file, and allows a later acquisition once the file is removed. The
regression is in `js/tests/store-exclusive-race.test.js` and passes on Node,
Deno and Bun.

## Protect a draft on the retained search URL

HeadHunter can open an application dialog while the tab keeps its search URL.
The exact parent permitted reuse in that state, so the new navigation could
discard an unsent letter. Before replacing the retained tab or closing extra
search tabs, the slot now checks their current documents for visible dialogs,
editable prose, sign-in or verification. The check reads element presence and
visibility only. If the check times out, the document moves or the request is
cancelled, the current request releases its controller without closing a reused
browser.

Run `node experiments/issue-56/search-retention-native.mjs --owner-dialog`
with the installed Chromium. The parent misses the expected refusal. The fix
preserves the unsent letter on both the retained tab and an extra tab. Once
the dialog is hidden, the next search closes the extra tab and reuses the
original process and target. The original lifecycle probe still passes.

Focused contract tests in `js/tests/job-search-retention.test.js` verify typed
CLI and Lino requests, rejected limits, cancellation during detach, distinct
controllers contending for the same profile via a symlink, and receipt validation
in the web client. The CV view accepts retention only when the connected server
advertises it.

## Reuse the browser for explicit vacancy collection

On the earlier CV view, collect a vacancy after a search with retention
enabled. The read closes the native process while the preceding search receipt
remains visible. Search, Collect and Refresh now share the retention settings
for the selected slot. The result reports the effective mode and idle limit
after a live read. A cache hit reports that it used the saved description.
Browser receipts are omitted from persisted vacancy snapshots.

Run `node experiments/issue-56/search-retention-native.mjs --collect`.
The isolated Chromium fixture verifies live collection, a cache hit with no
browser launch, a forced refresh, another search and closure after opting out.
The live reads use the original process and browser target. The CLI and both
Lino media types exercise the same receipt distinction.

[Before collection retention](data/vacancy-collection-before.png) ·
[After a live read](data/vacancy-collection-retained.png) ·
[After a cache hit](data/vacancy-collection-cached.png)

### Preserve owner tabs when a retained read fails

The focused regression opened a reused slot with another owner tab and a
failed opt-in read. The previous cleanup closed the whole browser. A failed
read now detaches from the already-running browser and releases its profile
lease. A new browser opened by a failed request still closes.

Run `node experiments/issue-56/search-retention-native.mjs --failed-read`
against the intercepted fixture. A failed vacancy navigation leaves the
unrelated draft intact, preserves the process and target and adds no saved
vacancy. No provider request was sent.

### Retain one browser across discovery reads

The CLI, Lino and the CV workspace accept the same opt-in for finite
discovery. A run saves the requested timeout and tab preference with its
other limits. The receipt reports that choice. Replaying a completed request
opens no browser, and changing the timeout requires a new request ID.

Run `node experiments/issue-56/search-retention-native.mjs --discovery`.
Starting from a retained search, the isolated Chromium fixture reads the
latest résumé, runs discovery search and collects one vacancy description.
All four live operations detach from the same process and tab. Replay
performs no additional browser operation. No provider request was sent.

[Before discovery retention](data/discovery-retention-before.png) ·
[After discovery retention](data/discovery-retention-after.png)

### Preserve a draft opened while a read finishes

Start a HeadHunter search with retention enabled, then run another search in
the same slot with retention off. Open a workplace draft after the reader
captures the search results. On `bd70f3dd`, cleanup closed the whole browser,
including the new draft, even though the read itself succeeded. Reused search,
vacancy and résumé readers now check for new tabs and recheck the complete
tab set for open forms before closing. If an owner opened a new tab or an
active form, the reader detaches. When the remaining tabs are still idle, the
next read can close the browser normally.

Run `node experiments/issue-56/search-retention-native.mjs --owner-draft-at-cleanup`.
The Chromium fixture verifies that the returned search result and original
process and browser target are preserved, alongside the exact synthetic
workplace text. Closing the draft allows the next read to close the idle
browser. Playwright MCP independently exercised the CV view with two successful
searches and then a `409` guard when the draft was still open. The page retained
the previous search result and displayed instructions for the blocked search.
No live HeadHunter requests were made.

[Draft before the old reader closed it](../../screenshots/issue-56-search-owner-draft/before.png) ·
[Same draft after the fixed reader finished](../../screenshots/issue-56-search-owner-draft/after.png) ·
[CV view with the follow-up search held](../../screenshots/issue-56-search-owner-draft/mcp-hold.png) ·
[Focused evidence](data/job-read-owner-draft.tar.gz)

## Open verification

Applications and manual login still need their own retention controls and
lifecycle verification. Authenticated HeadHunter behavior and HH01 as a
whole remain unverified.

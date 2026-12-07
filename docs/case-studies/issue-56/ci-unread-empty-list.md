# Restoring the provider view after the last unread reply

The [Chromium shard 4 job](https://github.com/link-foundation/meta-sovereign/actions/runs/47202856498/job/144602367902)
on `72fece5e` passed the selected-chat reply in
`question-unread-notices`, then timed out waiting for the stopped state.
The complete job log records the selected reply at line 1105, the scenario
failure at line 1106 and the stopped-result timeout at lines 1111–1115.
The scenario log in the hosted artifact records the same timeout.

The synthetic provider opens an already-read conversation with its unread
filter still selected and one unread row left in the list. The first pass
replies in the selected conversation. The repeating pass visits the remaining
unread conversation, sends its approved notice reply and returns to the
original URL. Reading that conversation removes the last visible row.

The earlier implementation located the list's scroll container through a
visible row on each restoration step. With no row left, it compared an
absent scroll position against the captured position. Local instrumentation
identified the list as the only failed restoration field and observed the
polling owner pause on that result. The stopped-state logic correctly
retained the unresolved restoration. The hosted timeout did not record the
individual restoration fields.

The fix keeps the original scroll container in the existing browser view
lease. When there are no visible rows, restoration can use that same element
while it is still connected and visible. The view lease and original URL
checks still run before restoration. The live row remains the source of the
container when rows are available.

## Reproduction and verification

```sh
E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome python3 -B experiments/issue-56/unread-empty-list.py /tmp/unread-empty-list-before --parent
E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome python3 -B experiments/issue-56/unread-empty-list.py /tmp/unread-empty-list-after
```

The first command temporarily uses the published `47deb6cf` production
module with the instrumented scenario and restores the working bytes in
`finally`. It sees the real synthetic reply receipt and fails at the settled
polling phase. The corrected Chromium scenario passes both cases, with zero
page errors. It requires a successful Stop response with the owner-stopped
reason, one settled pass, a cleared pending pass and a verified restoration.
The original URL and unread filter survive, the list goes from one row to
zero, and exactly two replies and one unread conversation visit are recorded.
Forty-five focused Node checks also pass. Scoped lint reports the same
existing complexity warning on both revisions and zero errors.

Playwright MCP independently observes the corrected receipt and Stop state.
Its fixture records the same two replies, one visit, empty composer and zero
page errors. The test server does not serve a favicon, which yields one
console resource error.

| Earlier restoration pauses the watcher                                                                              | Stop settles after verified restoration                                                                             |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| ![Confirmed reply with the incomplete restoration warning](../../screenshots/issue-56-unread-empty-list/before.png) | ![Confirmed reply with the original provider view restored](../../screenshots/issue-56-unread-empty-list/after.png) |

The [archive](data/ci-unread-empty-list.tar.gz) and
[hash manifest](data/ci-unread-empty-list.tar.sha256.json) preserve the full
hosted job, the selected browser scenario log, source snapshots, before/after
regression logs, independent browser result and screenshot hashes.
Exact-head hosted verification and authenticated provider acceptance remain
required. The verification used isolated synthetic chats and no real sends.

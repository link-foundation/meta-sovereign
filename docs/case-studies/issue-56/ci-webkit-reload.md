# WebKit reload investigation

[PR57](https://github.com/link-foundation/meta-sovereign/pull/57) remains draft.
The five workflows started at 2026-11-17 01:28:46 UTC for commit
`6a2b60cbd8adbbfbdcc652a7ea56e6de81224793`. Four passed. Main run
[43995881927](https://github.com/link-foundation/meta-sovereign/actions/runs/43995881927)
failed only in WebKit shard 2, job 133749902791.

The preserved job log reports `page.reload: The network connection was lost.`
at line 2248; lines 2703 and 2714 identify chat-loading and exit status 1.
The downloaded browser artifact shows chat 43 after automatic scrolling,
locating the failure at the Stories persistence reload. This is a navigation
failure, with no failing product assertion or JavaScript exception identified.
The full-run log request exceeded GitHub CLI's request limit; the complete
failed-job log and the relevant browser artifact are preserved instead.

Both bounded local WebKit checks pass: one with the original test and one with
added diagnostics. The historical root cause remains unconfirmed. The test now
names both reload checkpoints, and opt-in `CI_BROWSER_DEBUG=1` tracing records
failed requests with query values and fragments omitted. The default installs
no request listener. Twelve focused diagnostic tests pass. No assertion,
retry policy or timeout is weakened; future navigation failures still fail CI.

The [checked evidence archive](data/ci-webkit-reload.tar.gz) and
[manifest](data/ci-webkit-reload.tar.sha256.json) include exact-source workflow
metadata, the failed-job log, downloaded failure screenshot, both focused
browser logs, diagnostic tests and source changes. Fresh hosted verification
and all 40 unchecked issue criteria remain required.

## December 3 recurrence at the Stories setting

The macOS WebKit shard 6 job for `d6891b2ab4dea45ca1e95b8e846c69b49b294265`
reported the same main-frame HTTPS error after 304 ms. The same run passed the
earlier column-resize reload over HTTP/2. The
[complete job log](https://github.com/link-foundation/meta-sovereign/actions/runs/47228076954/job/144695442639)
records the resize at line 1640, cancellations for Chat reads and the application
bundle at lines 1654–1662, and the navigation failure at lines 1664–1671.

The original sequence passed in a bounded Linux WebKit replay. The hosted
transport failure remains unconfirmed outside macOS. The test switched to
Chat immediately before reloading, starting new Chat reads that the reload
could cancel. The revised sequence reloads while viewing the Stories setting,
checks that the switch is still off, opens Chat, and checks that Chat and the
profile send no new Stories requests. The initial HTTP/2 assertion and the
independent column-resize reload still run. Chromium and WebKit pass this
sequence locally. The revised sequence also passed on hosted macOS for
`678efc2e76cf1070377e5daacb3d2d5da4acd1ea`. The column-resize reload passed in
602 ms at line 1631, the Stories setting reload in 429 ms at line 1646, and the
Chat loading suite exited successfully at line 1656. The complete WebKit shard
finished successfully at 00:42:38 UTC on December 4.
[Hosted macOS WebKit shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47235375708/job/144715658228)

The [recurrence archive](data/ci-webkit-stories-reload.tar.gz) and
[manifest](data/ci-webkit-stories-reload.tar.sha256.json) preserve the full
failing and passing hosted jobs, the matching test sources, and the three
finite replay logs.

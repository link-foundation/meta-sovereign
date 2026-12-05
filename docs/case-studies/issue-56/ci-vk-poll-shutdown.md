# Drain VK Long Poll when the server stops

The [Windows Deno job on `cb0394c3`](https://github.com/link-foundation/meta-sovereign/actions/runs/47211293056/job/144633922869)
timed out in the experience-review case that exercises both Lino encodings.
At log lines 10519–10618, the résumé jobs and HTTP server closed while the
shared pull services remained pending. The pull services settled after 13,197
ms at line 10698, immediately after another fixture began closing. The
published trace grouped the pull runner and the VK inbox together.

The VK Long Poll checked its lifecycle before reading credentials. If
shutdown occurred while that read was pending, the disconnected result could
install a new 30-second idle timer after shutdown had canceled the existing
timers. A connected result could also start a request after shutdown. The
timer collection was shared across all instances, so a second server could
wake the first server's poll early. These races reproduce deterministically
and match the Windows trace. The corrected shutdown checks the lifecycle
after the credential read, after the poll and after recording a failure.
Each instance cancels its own timers. Shutdown still awaits the storage of
an in-flight batch.

## Reproduce and verify

```sh
MS_LIFECYCLE_DEBUG=1 node --max-old-space-size=384 --test --test-concurrency=1 js/tests/vk-longpoll-shutdown.test.js js/tests/vk-sync.test.js js/tests/cv-experience-review.test.js
```

In the first regression, Stop races a pending credential check. The
published code schedules an idle wait after Stop. The corrected test also
checks the connected outcome and observes zero provider starts. In the
second regression, the published code wakes another poll when the first
stops. Both regressions pass after the change. Node, Deno and Bun each pass
32 focused checks, including the original résumé case and an in-flight VK
batch that must finish writing before shutdown. Optional lifecycle traces
now name the VK inbox and pull runner separately.

The [source and run archive](data/ci-vk-poll-shutdown.tar.gz) and
[hash manifest](data/ci-vk-poll-shutdown.tar.sha256.json) preserve the complete
Windows job log, parent regressions, local checks and source. Hosted
confirmation requires a fresh Windows Deno job on the corrected commit.

The shared pull runner had a similar admission race. A scheduled tick could
finish its asynchronous readiness or due check after Stop, start a provider
read, then create a duplicate timer on a restarted runner. Two regressions in
`js/tests/pull-routes.test.js` hold each check across Stop and restart. The
corrected runner checks the identity of its schedule before admitting work
and rearming its timer. Already-started pulls still finish storing, and
explicit fetches still work without starting a background schedule.
The [source and run archive](data/ci-pull-schedule-admission.tar.gz) and
[hash manifest](data/ci-pull-schedule-admission.tar.sha256.json) preserve the
two parent failures and ten passing checks each on Node, Deno and Bun.

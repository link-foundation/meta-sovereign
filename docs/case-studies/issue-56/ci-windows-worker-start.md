# Cold Windows Deno worker startup

[Checks and release 47217546834](https://github.com/link-foundation/meta-sovereign/actions/runs/47217546834/job/144659048879) ran commit `b32edc48231619ef117dd4bd151b73a91985b4b2` at 22:27:30 UTC on 2026-12-03. Windows Deno shard 2 passed 2,795 tests and 57 steps and failed the default rolling CLI host test. Its ten-second readiness probe still received `ENOENT` from the host's named pipe. The original log and focused replays are preserved in the [evidence archive](data/ci-windows-worker-start.tar.gz) with a [SHA-256 manifest](data/ci-windows-worker-start.tar.sha256.json).

| Log lines   | Observation                                                                       |
| ----------- | --------------------------------------------------------------------------------- |
| 22354–22361 | The probe failed after 10,389 ms. CLI import and command setup took 91 and 20 ms. |
| 22362–22374 | The host copied and verified 2,330 files. The release was ready after 2,935 ms.   |
| 22375–22380 | The process spawned after 9 ms and emitted its first output after 5,064 ms.       |
| 22378–22383 | Application import started after 5,065 ms and had no finish receipt at teardown.  |
| 23735–23757 | The failure retained its named-pipe error. The shard reported one failed test.    |

The host was doing snapshot preparation and interpreter startup in series. The trace gives the elapsed time between spawn and output. It does not distinguish scanning, runtime initialization, and runner scheduling during that interval.

The first Windows Deno worker now starts its interpreter after the public listener binds and while the host stages its verified release. It waits on private stdin with only built-in dependencies loaded. After verification the supervisor supplies the accepted entry and waits for its IPC reader to attach before sending initialization. A failed stage closes the listener and drains the idle process. The application still opens the store and backend before public readiness and control-pipe publication. The readiness, test and job budgets stay the same.

Two targeted checks cover interpreter overlap and child closure on stage refusal. They run through the same host and private child pipe on Node, Deno and Bun. Existing tests also cover busy-port admission, ordinary startup, Deno's offline dependency reuse, and application-worker drainage. Run the finite parent replay with `python3 -B experiments/issue-56/rolling-worker-start-parent.py`. Hosted Windows validation is tracked in [PR 57](https://github.com/link-foundation/meta-sovereign/pull/57).

## December 4 recurrence

[Windows Deno shard 2 on `4e282474`](https://github.com/link-foundation/meta-sovereign/actions/runs/47291791531/job/144903573662) passed 2,825 tests and 57 steps and failed the same cold CLI test. Job log lines 23062–23096 show the idle interpreter reporting ready in 89 ms and verified staging completing in 2,970 ms. The host wrote initialization after 5,177 ms. The worker began importing immediately and emitted a single baseline sample at 5,179 ms. The named pipe was still absent after 10,346 ms. The final error and count are at lines 24536–24559.

The trace now records when the host requests and writes the verified entry and when the child starts and finishes loading it before initialization. Set `MS_LIFECYCLE_DEBUG=1` to emit the phase timeline. The focused bootstrap test verifies the ordering. The two gaps still require a hosted Windows trace: the interval between verified staging and initialization and the unfinished application import.

In the next hosted run, `7bb34be0` completed the Windows Deno shard with 2,826
passed and six ignored (job log line 24553). The cold host reported ready at
7,271 ms (line 23062). Request, pipe write and child receipt all landed within
2 ms of each other, beginning at 2,952 ms. Loading the worker entry then took
1,759 ms. Application import took another 2,042 ms (lines 23087–23096).
The configured host was ready in 4,446 ms (line 23128). This run stayed within
the original bound and gives a successful trace for comparison with the earlier
cold-start failure.
[Hosted Windows job](https://github.com/link-foundation/meta-sovereign/actions/runs/47297856042/job/144926573925)

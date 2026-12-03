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

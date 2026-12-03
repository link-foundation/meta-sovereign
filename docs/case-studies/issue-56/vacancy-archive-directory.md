# HeadHunter private vacancy archive directory

The pinned HeadHunter automation accepts `vacancy-cache-dir` and
`VACANCY_CACHE_DIR` as the location for private Links Notation descriptions.
The application previously read this environment variable only while looking
for older files to import into the default workspace. An explicit command
configuration could neither redirect new writes nor recover the separate
archive. The three original tests in
`js/tests/vacancy-archive-directory.test.js` reproduced those failures on
`e6f6f641`.

The foreground vacancies commands and `serve` resolve
`--vacancy-cache-dir=<dir>`, then `VACANCY_CACHE_DIR`, then
`vacancyCacheDir` from the selected or current `.lenv`. Relative paths are
resolved from the command's working directory. Embedded servers can pass
`vacancies.vacancyCacheDir` at startup. The server configures the opened
workspace before Forms or Vacancies can read it. Browser requests use the
server's configured archive and cannot choose a host path.

A configured root contains a `.meta-sovereign-vacancies` directory for
private typed Lino records, separate from legacy numeric filenames. New
directories and files use private modes where the host supports mode bits.
Successful writes atomically replace a complete record. Within a process,
writes to the same archive queue in order. The existing process lock prevents
simultaneous writers from other processes. If it is held by another process,
the operation can be retried after that writer releases it.

Existing workspace snapshots remain readable. An archive snapshot takes
precedence when both copies exist. The shared vacancy history and technology
analysis use the merged view. Forms sees the same latest snapshot and
confirmed application delivery retains the first receipt time during a
concurrent description refresh. The separate archive keeps the original
legacy notation alongside its parsed projection. A read of an absent empty
archive leaves the directory absent.

The archive is host-local. Keep the directory with the selected host's
private data when backing it up or moving it. Previously stored workspace
snapshots, generated analysis reports and explicitly retained journals have
their own storage lifecycles. An offline browser reads its own local
workspace, and sees the host archive again when it connects to the server.

## Verification

Run this target on an isolated local store and HTTP fixture.

```sh
node --test --test-concurrency=1 js/tests/vacancy-archive-directory.test.js
```

Seventy-one focused vacancy checks passed on each of Node and Deno. They cover private file modes, restart without provider
access, delivery while a vacancy refresh is awaiting its native read,
exact legacy input, argument validation before workspace open, and separate
text and binary Lino requests. Both Lino fixtures submit an alternate host
path and check that all reads and writes use the configured one.

The pinned source declares the setting in
[HeadHunter configuration](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/config.mjs#L177-L181).

## Changing the path while the server is running

Start `serve` with a separate archive containing a synthetic vacancy and leave
its listener running. Run `serve` again for the same store without the archive
setting. On `d2a3011c`, the second command reports that the version is already
running and keeps the original path. The stable host merges incoming worker
options and retains its initial environment. Omitting the path could neither
replace the old setting nor clear that environment fallback.

The command now passes its resolved archive choice on every invocation. When
there is no separate archive, the incoming worker explicitly uses workspace
storage. Legacy discovery also honors the resolved selection. Restoring the
original setting makes the existing archive available again on the same
listener. The worker leaves the archived records in place while the setting
is absent.

The regression in `js/tests/rolling-cli.test.js` fails on the published parent
and verifies the unchanged invocation, removal and restoration through the
public Lino endpoint. All 22 focused checks pass in Node and Deno across this
test and the separate archive and legacy cache suites.

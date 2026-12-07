# Hosted Forms assignment check isolation

Two browser jobs at `bfe7756a` reached the PNG review after an earlier scenario
intentionally created a fixture repository. PNG review asserted that the shared
fixture had never created a repository, so the earlier operation failed the later
check. The corrected test records the starting counters and verifies that image
review adds zero repository writes and zero employer submissions. The full
assignment group still runs publication and PNG review in order. [Chromium shard 7 log](https://github.com/link-foundation/meta-sovereign/actions/runs/47249473130/job/144763929574)
· [WebKit shard 7 log](https://github.com/link-foundation/meta-sovereign/actions/runs/47249473130/job/144763930245)

The Chromium visual-instructions lane unexpectedly ran broad Forms review and
source-graph scenarios before reaching the JPEG. Its elapsed time reached the
existing 180-second browser check deadline. The runner used a separate list to
choose which scripts received `FORMS_GROUP`. The new visual-instructions entry
was present in the browser registry and absent from that list. The runner now
passes the registered check name to its shared Forms entry point, so the visual
job runs JPEG and PDF scan review. The group deadline and the separately
registered source-graph coverage remain intact. [Chromium shard 2 log](https://github.com/link-foundation/meta-sovereign/actions/runs/47249473130/job/144763929656)

The focused local replay of the original assignment group also reached its
180-second bound after ten completed scenarios. Linked text, Markdown, PDF,
plain attachment and DOCX checks now have a separate group. The assignment
group retains the ordered publication and PNG review scenario that exercises
the counter regression. All three groups remain mandatory for both engines.

Run a registry entry in isolation through the hosted runner. The check count
is calculated from the current registry.

```sh
check=forms-assignment-visual-instructions
E2E_SHARD=$(env -u NODE_OPTIONS node -p 'const checks = require("./js/scripts/browser-checks.json"); `${checks.indexOf(process.argv[1]) + 1}/${checks.length}`' "$check")
export E2E_SHARD
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node js/scripts/run-browser-checks.mjs
```

All three registry entries passed in Chromium and WebKit. Each selected check
finished between 74 and 113 seconds. The mandatory browser registry contract
also passed. [Run evidence](data/ci-forms-isolation.tar.gz)
· [File hashes](data/ci-forms-isolation.tar.sha256.json)

The successor `6f3cc274` failed two workflow contracts before hosted browser
jobs ran. The added entries made three of the eight shards contain 23 checks,
above the established cap of 22. Nine shards preserve the cap, individual
180-second deadlines and mandatory coverage in both engines. The Forms runner
contract also still routed every synthetic entry to the same fake script. Its
fixture now uses the production script path for the shared groups and verifies
that unrelated checks clear an inherited `FORMS_GROUP` value. The focused
contract replay reproduced both failures and passed after the fixes.
[Hosted contract log](https://github.com/link-foundation/meta-sovereign/actions/runs/47255298873/job/144781518632)

The `8a5fd8e0` workflow passed those contracts. Its lint job failed at
`js/tests/ci-browser-shards.test.js:342` (job log line 885) because the
assertion concatenated the literal GitHub matrix expression. The test now
escapes the matrix expression in a template literal and still interpolates
the number of shards. The same lint rule reproduced locally, then passed
with the corrected source. [Hosted lint job](https://github.com/link-foundation/meta-sovereign/actions/runs/47257246315/job/144788221590)

On December 4, WebKit recorded successful linked HTML and Markdown reviews,
then timed out while closing the linked PDF review (job log lines 1025–1063).
The review helper now records the original scenario error before cleanup and
keeps it if cleanup also fails. A cleanup-only failure includes the remaining
card count, review error code, close-control state and owned browser state. The
focused WebKit replay passed HTML, Markdown, PDF, text attachment and DOCX
checks with the existing deadlines and zero employer submissions. The hosted
PDF failure did not reproduce locally.
[Hosted WebKit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47291791531/job/144903572725)

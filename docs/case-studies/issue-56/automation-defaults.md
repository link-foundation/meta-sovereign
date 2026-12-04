# Shared desktop automation file defaults

Issue 56 requires the desktop reference's layered configuration through shared
CLI, server and UI mechanisms. The pinned reference is
`konard/vk-bot-desktop@8fbf3b7c42fd8e995ef137cab9b9653a7dc9b1a1`.
Its configuration/storage requirements cover readable Links Notation, global and
local files, application state/cache, lino-arguments, redacted diagnostics,
verbose defaults and legacy list shapes. Its bot configuration includes six
feature switches, intervals, limits, priority friends and message variants.

At published parent `b98098b7d0b55d60557024eab21461068798641a`, server startup
files accept only the server section. Native automation settings read durable
records or built-in defaults, and policy CLI commands never read application
configuration. The server also ignores an injected automation-defaults option.
Consequently the existing layered runner and appearance settings cannot supply
the six bot policies.

## Legacy numeric VK references

The configured policy readers accept numeric VK references in older Lino and
saved lists. In a protected-user list, `id13`, `@id13` and
`https://m.vk.com/id13?ref=fixture` all refer to user 13. Wall destinations
and restricted wall destinations accept a negative numeric ID or a
`club`, `public` or `event` prefix. Commas, semicolons and whitespace may
separate references. The reader retains recipient types, list limits and the
saved enabled state. Unresolved screen names, wrong recipient types and
lookalike hosts cause a configuration refusal.

On `aa6df6d9`, start `serve` or Electron with the global friends list
`["7", "https://m.vk.com/id11?ref=fixture"]`. Startup rejects the list as
invalid configuration. The regression checks the same startup paths with three
layers, confirms five protected users and both normal and restricted wall
destinations, and checks that wall posting remains paused. Node, Deno and Bun
each passed 66 targeted cases. No provider request was made.
[Regression](../../../js/tests/automation-defaults.test.js)
[Evidence](data/vk-legacy-numeric-config.tar.gz)
[File hashes](data/vk-legacy-numeric-config.tar.sha256.json)

## Legacy bare list keys in configuration files

The [pinned desktop store](https://github.com/konard/vk-bot-desktop/blob/8fbf3b7c42fd8e995ef137cab9b9653a7dc9b1a1/src/lino-store.js#L186-L216) reads a bare list key as an empty object, which its policy readers normalize to an empty list. A literal `priorityIds` line in a Meta Sovereign VK policy previously caused a general configuration refusal if the policy also had a keyed value. A policy containing just that bare line decoded as an array of policy names.

The startup reader now recognizes bare keys for declared VK list fields in the global file, the local/selected file and the inline CLI document. It uses the Links Notation syntax tree to reach only the named policy definitions, then parses the result with the normal codec. An empty local list clears the corresponding global list while inheriting unrelated settings. Quoted and multiline list entries stay intact. Bare scalar or credential fields and duplicate bare/explicit declarations still refuse with the existing scope-specific error. The input file stays intact.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 --test-name-pattern='literal bare VK|bare scalar' js/tests/automation-defaults.test.js
```

The test reproduces the failure at `8830e970` and verifies the shared startup reader, desktop configuration and public CLI after the fix. Node passes all 38 focused configuration and parser tests. Deno and Bun each pass 37 and skip the existing Node-only FIFO test. The tests use temporary stores and make no provider requests. [Run and source archive](data/vk-bare-config.tar.gz) · [File hashes](data/vk-bare-config.tar.sha256.json).

## Fresh workspace intervals

The [pinned desktop defaults](https://github.com/konard/vk-bot-desktop/blob/8fbf3b7c42fd8e995ef137cab9b9653a7dc9b1a1/src/bot/config.js) specify 9 minutes for wall invitations and 23 hours for birthday greetings. At `e47aa545`, the native settings readers returned 60 minutes for both policies on an empty workspace. The same regression confirmed the four other intervals already matched the reference.

The shared readers now return the reference intervals with all six policies paused in an empty workspace. The regression also saves a 60-minute interval for both policies and verifies that the owner values are read back exactly. All 35 focused checks passed in each of Node, Deno and Bun, including the existing CLI and both Lino transport tests. The browser bundle was rebuilt from the corrected shared settings. [Regression](../../../js/tests/automation-defaults.test.js) · [Evidence](data/vk-native-intervals.tar.gz) · [File hashes](data/vk-native-intervals.tar.sha256.json)

Phone-width browser verification showed the wall limit inherited the label “Maximum greetings” from the greeting policy. The wall planner applies this limit to eligible community invitations in a single run. All four locales now label the actual limit, and the localized interface regression reproduces the previous English label and verifies distinct wall and greeting labels. Playwright MCP verified the accessible label, the default limit of 10, the 9-minute interval and the cleared automation checkbox. It also verified the birthday default of 1380 minutes with scheduling paused. The isolated fixture closed with zero provider writes. [Before](../../screenshots/issue-56-vk-wall-limit-before-phone.png) · [Wall after](../../screenshots/issue-56-vk-wall-interval-phone.png) · [Birthday](../../screenshots/issue-56-vk-birthday-interval-phone.png)

## Implementation and precedence

Optional `automations.vk` file defaults now support `online`, `friends`, `cleanup`,
`outgoing`, `wall` and `birthday`. Native validators, compatibility list readers,
acknowledged persistence and scheduler guards remain shared. Unknown fields and
credentials refuse; diagnostics contain a generic scope-specific error without
private values or paths. Each file layer must validate before a later override.
Files and inline readable Lino have the existing 64 KiB byte limit.

Within each policy the global file is overlaid by the local/selected file and
then explicit `--automation-defaults=<readable-Lino>`. Lists replace earlier
lists. Validated defaults are bound to the final runtime store wrapper in a
WeakMap, cloned on assignment/read and never written into durable owner records.
Native saved owner fields take precedence, including saved pauses. Existing
explicit policy command flags save an acknowledged owner choice as before.
Removing a configured default restores the built-in value when no owner setting
exists. No data-store decorator, global environment change or credential copying
is involved.

The CLI, Electron startup, direct server options and rolling worker use the same
validation and policy readers. Reading settings does not start provider work.
Explicitly enabling a previously unconfigured policy can enable it when the
server scheduler starts, subject to existing credentials and delivery guards.
Invalid direct server configuration refuses before logs, directories or services
open. Policy CLI validation similarly precedes opening its writer/reader.

An initial focused compatibility run exposed a new rolling regression: an absent
initial `automationDefaults` property differed from `{}` sent by repeated serve,
causing an unnecessary worker replacement. Initial host options now normalize
the empty value. An actual CLI regression checks unchanged worker reuse, changed
file readback, removal back to native defaults, retained public port and retained
host PID. This also prevents stale defaults surviving file-section removal.

The [four-language guide](../../SERVER-CONFIGURATION.md) documents the complete
field mapping, precedence and protected-credential controls. The
[readable example](../../../examples/desktop-automation-config.lino) keeps all
six policies explicitly paused. A regression parses this exact example and
confirms all six effective switches.

## Finite verification

```sh
node --max-old-space-size=384 --test --test-concurrency=1 experiments/issue-56/automation-defaults-parent.mjs
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/automation-defaults.test.js js/tests/rolling-cli.test.js
```

The exact published parent fails eight configuration regressions with two
independent compatibility controls passing. Corrected source passes all ten
configuration checks, including all six actual public CLI reads, text and binary
Lino API reads, acknowledged owner edits, restart, inline UTF-8 byte limits,
protected-secret refusal, owner-pause precedence and isolated stores. All three
rolling checks pass. Thirteen startup/desktop and eleven diagnostics checks pass
after the runtime-store initialization extraction. The earlier 80-check
compatibility run had 79 passes and the now-reproduced rolling mismatch; its
original log is retained rather than presented as a clean run.

All fixtures are finite, use private temporary stores and close owned servers and
CLI children. They do not contact VK, run a real scheduler or send provider
mutations. No full local runtime/browser matrix or source build is used.
Scoped lint, formatting, secrets, source/document limits and the unchanged
duplication gate are recorded in the independently hashed
[source-bound evidence](data/automation-defaults.tar.gz). The full hosted matrix
for the new source remains required after publication.

This unit does not accept the entire VD07 contract. The full bot/storage/logging
and protected-secret contract still needs a source-to-evidence audit alongside
fresh hosted results. Inventory remains **88 verified / 30 unfinished**.
[PR #57](https://github.com/link-foundation/meta-sovereign/pull/57) stays draft and
unmerged; every unfinished requirement remains required.

## Separate release preparation from configuration readback

The [Windows Bun job for `f0341eed`](https://github.com/link-foundation/meta-sovereign/actions/runs/47243028659/job/144742733074) reports the 10-second readiness deadline at line 47021. The private control socket had yet to open while the snapshot copy reached only 879 of 2,341 files at 9.534 seconds, as recorded at line 47035. The independent cold-start test in the same job opened its control socket within the budget.

The readback test now stages a verified snapshot for its private store before starting the CLI. The standard CLI still verifies that snapshot, opens the listener and starts its worker. The test retains the same readiness and overall budgets, public listener and host identity assertions, and all changed, cleared and owner-saved configuration assertions. The independent cold-start and snapshot tampering tests still copy from the checkout.

```sh
NODE_OPTIONS='--max-old-space-size=384 --import=./experiments/issue-56/rolling-cold-copy-delay.mjs' MS_LIFECYCLE_DEBUG=1 node --test --test-concurrency=1 --test-name-pattern='rolling serve replaces and clears' js/tests/rolling-cli.test.js
```

The fixture delays exactly one cold CLI copy by 10.5 seconds and reproduces the readiness failure without load generation. The corrected test passes with the delay hook armed. Node, Deno and Bun each pass all seven focused checks. The Bun rerun uses the workflow's existing 30-second test timeout after the local default of five seconds interrupted the independent cold-start case. The archive retains both runs along with the source, reproduction and hosted log excerpt. [Evidence](data/ci-rolling-config-warm.tar.gz) · [File hashes](data/ci-rolling-config-warm.tar.sha256.json)

## Stage the release before testing archive configuration

The Windows Node shard at `bfe7756a` reached the initial readiness deadline
in the separate inherited-vacancy-archive case. Its named pipe did not exist
when readiness expired. The earlier configuration test passed in the same job.
The archive case was still building a fresh release before starting its host.
A single 10.5-second delay in the spawned CLI's first copy reproduces the
missing control endpoint locally. [Windows Node job](https://github.com/link-foundation/meta-sovereign/actions/runs/47249473130/job/144763931365)

Staging the verified release during fixture setup isolates the archive assertions
from release copying. The test still starts the real host, checks the inherited
archive, clears it on a rolling replacement and restores it on the next one.
The separate cold-start test continues to exercise checkout preparation. There
are no changes to application startup or readiness deadlines.

```sh
MS_LIFECYCLE_DEBUG=1 NODE_OPTIONS='--import=./experiments/issue-56/rolling-cold-copy-delay.mjs' node --test --test-concurrency=1 --test-name-pattern 'clears a removed vacancy archive' js/tests/rolling-cli.test.js
```

The delayed case fails once on the parent and passes once after staging. Node,
Deno and Bun each pass all seven focused rolling checks. [Run evidence](data/ci-rolling-archive.tar.gz)
· [File hashes](data/ci-rolling-archive.tar.sha256.json)

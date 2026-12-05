# Existing workplace field review and native preparation

An owner can propose company, position, description, month-precise start/end,
current status, website, city and industries for one existing single-CV HH
workplace. The CV screen, CLI and both Lino encodings share an immutable
export/job/record-bound plan, explicit approval and durable draft-only preparation.
This is partial HH14/HH16 work in [PR #57](https://github.com/link-foundation/meta-sovereign/pull/57).

## Reproduction and cause

Published `2389fc8e2e3c8ae72277d0becc720dd56c6b06f5` supports reviewed workplace
descriptions but has no full-field proposal service, preparation kind or panel.
Select an existing verified CV export, its job and native record ID, then request
`cv-workplace-plan` or `cv-prepare` with `reviewKind: workplace`: the old service
and validator refuse them. Three finite replays independently substitute actual
parent service, option validator and web bundle, record the expected failures,
and restore each file unconditionally. The before image uses that published bundle.

Pinned primary reference
[`hh-cv-editor.mjs`](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/hh-cv-editor.mjs)
provides the behavior reference for native React controls and localized identities;
its area/industry source snapshots are preserved. Existing preparation admission,
source privacy validation, durable writes, cancellation, exact native record reads
and controlled keyboard helpers are reused. No reference code is copied.

## Contract and implementation

A draft binds the original verified export ID/hash, job index, existing numeric
record ID, browser slot, original job, complete desired fields, localized metadata
and recomputed differences. Validation rejects invalid months, inconsistent
current/end dates, unknown/duplicate identities, malformed website, unknown fields,
private contact additions and forged differences. Industry identity is unordered;
response verification canonicalizes the requested set without accepting duplicates.

Area trees and existing industry dictionaries are loaded explicitly in RU/EN.
Public requests omit credentials, refuse redirects, bound response size/deadline,
and use validated 24-hour caches. Duplicate or ambiguous IDs/names refuse approval.
UI rendering bounds search results; API response validation rejects malformed or
oversized dictionaries. Approval rechecks exact original artifact bytes and job,
stores a new immutable reviewed fingerprint, and has idempotent recovery.

Preparation accepts only that stored reviewed plan. The exact query-free existing
HH workplace must already be open, hydrated, writable and bound to one matching CV.
A fresh bounded authenticated native GET proves its full saved fields and checkbox
membership. Missing/ambiguous controls, wrong record, shared memberships, stale
saved values, provider challenges or owner drafts refuse typing.

Native keyboard events update text and year controls; native month, localized city
and industry pickers update identity fields. Empty website uses native Backspace;
maxlength insertion preserves the final code point. The industry dialog's own Save
only confirms that picker selection; the workplace Save is never pressed. Every
step checks other fields/memberships and owner focus. Owner edits detected during
readback or typing are preserved without restoration. Final raw and parsed fields
must match the approved plan. Default-off content-free preparation tracing remains
available. The receipt explicitly reports `providerSaved: false`.

The panel shares the existing preparation state/cancellation authority. A lost
POST reply reloads the same reviewed plan and durable request on a 390px phone;
status performs no additional attachment or typing. Compatibility testing exposed
a cancellation with no admitted CV language: the shared receipt called uppercase
on null and crashed. A four-locale rendering regression fails before the fix;
identity rendering now includes only fields actually present.

CLI operations are `vacancies-cv-workplace-source`, `-dictionaries`, `-plan`,
`-plan-stored` and `-review` (each after the common `vacancies-cv-workplace` prefix).
Plan input uses a bounded `--file` with JSON, text Lino or binary Lino fields;
`--export-id`, `--resume`, `--job-index`, `--record-id` and `--browser-slot` bind it.
Preparation uses `vacancies-cv-prepare --review-kind=workplace` with its reviewed
fingerprint, `en:workplace` or `ru:workplace`, and the same record. Trusted API
routes under `/api/vacancies/cv-workplace-*` share the service. UI controls and
receipts are localized in English, Russian, Chinese and Hindi.

## Verification and evidence

```sh
node --test --test-concurrency=1 js/tests/cv-workplace-fields.test.js
deno test --parallel=1 --allow-all --no-check js/tests/cv-workplace-fields.test.js
python3 -B experiments/issue-56/cv-workplace-fields-before.py
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node experiments/issue-56/cv-workplace-fields-browser.mjs
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node js/tests/e2e-cv-prepare-browser.mjs
```

Nine new checks pass per Node/Deno, including immutable approval, source drift,
invalid/forged plans, public dictionaries, both trusted Lino encodings, bounded
CLI formats, four locales and null-identity cancellation. Before the final receipt
case was added, 61 focused compatibility checks passed per runtime. Scoped lint,
formatting, secret scanning and the unchanged 6.5% duplication gate pass.

Four new native WebKit cases cover all nine fields, date/current controls, website
clearing, localized picker identities, concurrent owner edits, shared/wrong/stale
forms and lost-reply phone recovery. Seven attachments drain, five fresh reads
complete, zero workplace Saves and no page errors occur. The mandatory preparation
entry passes all 21 new/existing scenarios (About, cancellation, description and
full fields). All fixtures own isolated servers; the user's application is untouched.
Playwright MCP is unavailable here; native Playwright WebKit is the fallback.
This evidence is not authenticated live-provider parity or a full local matrix.

Before, actual published bundle:

![Published CV screen before field review](../../screenshots/issue-56-cv-workplace-fields/before/cv-workplace-fields-before.png)

After:

![Approved desktop differences](../../screenshots/issue-56-cv-workplace-fields/after/cv-workplace-fields-desktop.png)

![Prepared native fields with owner Save untouched](../../screenshots/issue-56-cv-workplace-fields/after/cv-workplace-fields-native.png)

![Phone recovery of the same durable request](../../screenshots/issue-56-cv-workplace-fields/after/cv-workplace-fields-phone.png)

`data/cv-workplace-fields.tar.gz` and its hash manifest retain changed sources,
actual parent bytes/failures, full focused logs, reference sources and screenshots.
Parent hosted Checks `43254148533` at `2389fc8e` has a separate WebKit shard-4
failure: log lines 1163–1170 show an initially offline sync peer rediscovering the
server, reloading and being read before its API exists. The complete 1,233-line
job log and timestamps are preserved. Other completed jobs pass, but this is not
a passing whole matrix. Exact new-head hosted validation remains required.

Area removal is refused before typing because its native clear semantics remain
unverified. Shared record copy/detach, cross-CV jobs, new records/identities, durable
batches, hidden metadata, bilingual provider Save/readback, authenticated parity
and every other unchecked issue criterion remain unfinished. This unit does not
complete HH14–HH20 or issue #56; keep the PR draft and unmerged.

Later pinned-source inspection confirms that empty area changes are explicitly refused by the reference editor as well. Separately reviewed existing shared-record deselection is now verified in [membership evidence](cv-workplace-membership.md); shared copy/new identities and the remaining broad criteria stay unfinished. The original frozen archive retains the earlier investigation state.

## Use the dedicated editor for a queued workplace

A reviewed edit to an existing workplace can wait for the owner in the private
CV editor profile while Jobs search remains available. Pass `--open-editor=true`
to `vacancies-cv-workplace-queue-prepare` or `openEditor: true` to the Lino
operation. To observe an already open draft in that profile, also pass
`--observe-existing=true` or `observeExisting: true`. The editor choice is part
of the durable attempt. Reuse the same request ID and editor choice to recover
its receipt. A caller selecting the dedicated profile must omit a Jobs tab ID.

The queue keeps its existing ordered Save rules. The exact reviewed workplace
and source are rechecked before editing or adoption. The queue stays pending
until the owner Save is verified and retains the proposal. The focused
regression previously returned an attempt attached to the Jobs lane even when
asked for the dedicated editor. All 17 focused Node checks now pass. The new
case exercises both Lino encodings, Jobs search during the pending Save and
one editor admission across replay. The case uses fixture readback evidence.

```sh
node --test --test-concurrency=1 js/tests/cv-workplace-queue.test.js js/tests/cv-prepare.test.js
```

In the CV panel, select **Use a separate CV editor** before choosing **Prepare
queued edit** or **Verify Save in open draft**. The choice applies to the
current queue view. Chromium and WebKit verified the ordered pair at 390 px,
with the English edit using the dedicated path and the Russian edit using the
default after reload. The same browser regression runs in the hosted workplace
Save group. An independent Playwright MCP run verified two owner Saves, two
fresh snapshots, one dedicated admission and zero page errors. Both browsers
and their loopback fixtures closed.

| Earlier queue                                                                                          | Separate editor selected                                                                                              |
| ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| ![Earlier workplace queue](../../screenshots/issue-56-cv-workplace-dedicated-editor/earlier-queue.png) | ![Separate CV editor selected](../../screenshots/issue-56-cv-workplace-dedicated-editor/separate-editor-selected.png) |

### Let the server admit the next reviewed workplace

Set `CV_ALIAS_AUDIT_BROWSER_SLOT=jobs` and
`CV_ALIAS_AUDIT_PREPARE_WORKPLACES=true` to let the owning server prepare one
already approved and queued workplace at a time in the dedicated editor. The
embedding equivalent is `vacancies.cvAliasAudit` with `browserSlot` and
`prepareWorkplaces: true`. The review queue has priority over ordinary alias
audits in this mode. It advances only after verified owner Save and editor
release. The CV panel for the configured Jobs slot automatically shows the
latest preparation receipt and refreshes the queue after the owner Save is
confirmed. Manual status refresh remains available.

An interrupted dedicated preparation produces a single passive observation of
its exact reviewed draft. This path attaches to the existing profile and
checks the draft without navigating or typing. A missing or mismatched draft
leaves the first pending item for owner review. The loop can resume an
automatic admission whose request ID was saved before any preparation receipt
was created. A stopped or revised draft remains pending.

The server regression failed before the worker admitted the English edit. With
maintenance enabled, it verifies the two admissions in order, holds the
Russian counterpart until the English Save and observes both saved states. A
queue regression verifies that interruption causes only one passive recovery
and that an inactive worker opens zero editors. All 23 focused Node checks
passed. These tests use private fixture readbacks.

```sh
node --test --test-concurrency=1 js/tests/cv-alias-audit.test.js js/tests/cv-workplace-queue.test.js js/tests/cv-prepare.test.js
```

The earlier CV panel stayed on the queued row while the owner editor was open.
The browser regression now checks that the waiting receipt appears without a
manual status request and that the row advances only after the fixture's owner
Save. Chromium, WebKit and an independent Playwright MCP run verified the
flow at 390 px with one dedicated editor and one explicit owner Save.

| Earlier CV panel                                                                                                                             | CV panel after automatic admission                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| ![Queued row while the earlier CV panel waits for manual refresh](../../screenshots/issue-56-cv-workplace-automatic-queue/earlier-queue.png) | ![Automatic preparation waiting for owner Save](../../screenshots/issue-56-cv-workplace-automatic-queue/awaiting-owner-save.png) |

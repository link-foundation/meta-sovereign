# Confirm a reviewed HeadHunter CV draft after Save

Open the CV named in a saved technology review and select **Verify the native Save** before preparing its About text or an exact workplace description. The preparation receipt shows that the draft is ready while the original editor is held for review. Edit the text if needed, then choose Save or Cancel in HeadHunter. The foreground CLI accepts `vacancies-cv-prepare --observe-save=true` and emits the armed and terminal receipts in order.

The observer listens for the trusted native event on the original editor. It reuses HeadHunter's saved CV export and workplace readback verification, compares the actual click-time fields, and records the admitted CV hashes and export digests. The receipt distinguishes the reviewed proposal from text the owner edited before saving. Cancellation, observer shutdown, a closed editor without an observed Save, a changed identity and mismatched readback retain an unconfirmed state. Reload recovers the receipt by request ID. Repeating the same request returns the existing result.

## Reproduction and verification

The parent review could prepare About and report **Draft prepared**. The first automated regression expected `awaiting-save` and got `uncertain` when the service ignored the observation option. The parent Chromium screenshot uses the same reviewed draft on the previous built bundle.

- `js/tests/cv-prepare-owner-save.test.js` verifies admission, duplicate and conflict handling, stored evidence, refusal, cancellation, both Lino encodings and the foreground CLI. The focused run includes the existing CV preparation, cancellation and watch clock tests. Node and Deno each pass 39 checks.
- `node experiments/issue-56/cv-prepare-observation-browser.mjs` verifies trusted native Save, exact readback after an owner edit, reload recovery and native Cancel through the production bundle. The isolated provider records zero Save clicks and zero export reads before owner action, then one Save and one fresh export. The retained-text path also passes independently through Playwright MCP at 390 px with no page exceptions or panel overflow.
- [Parent preparation](../../screenshots/issue-56-cv-observe-save/before.png), [awaiting the owner](../../screenshots/issue-56-cv-observe-save/awaiting.png), and [confirmed readback after reload](../../screenshots/issue-56-cv-observe-save/after.png) use the same local reviewed CV and synthetic provider.

HH03 and HH19 retain the remaining pinned bilingual alias orchestration, staged per-field replanning and authenticated verification. Native evidence in this case study comes from an isolated fixture.

## Refreshing a bilingual review

A verified Save for either selected CV makes the two original exports too old for another draft, review acknowledgement, or provider preparation. Export both selected CVs after the Save and generate a new review. The cached review remains available with its original fingerprint and selection. Saves for another CV or browser slot leave it usable.

Run `node --test --test-concurrency=1 js/tests/cv-technology-freshness.test.js` to reproduce the previous service accepting stale evidence. The regression verifies that a mixed old and fresh pair is rejected, both newer exports can produce a new review, the owner's edited text is retained, and a refused preparation never attaches to a browser. The hosted Chromium scenario also attempts to reuse a review after an actual native fixture Save and reload, verifies the refusal, and checks that no browser is attached again.

The CV panel keeps the old selection available for inspection and disables further preparation. **Export both selected CVs** opens one owned export job. When both exports are ready, the panel selects the two exact new receipts for **Build local review**. Reload recovers the export job and receipt list. Preparation still requires a reviewed selection on the new fingerprint.

Run the paired export from the CLI with `vacancies-resume-export --resumes=<russian-hash>,<english-hash> --formats=html`. The two hashes are resolved against the same freshly observed account list before either download. A missing CV refuses the whole selection before any download. The native Chromium route checks exercise a missing hash in text Lino and the selected two downloads in binary Lino. The separate CV browser test uses a stub for the paired export transport, performs a trusted Save in the native editor fixture, and verifies that the new review uses the edited biography. Independent Playwright MCP verifies the same workflow through reload on a 390 px viewport.

[Before refresh controls](../../screenshots/issue-56-cv-refresh-review/before.png) · [Refresh required](../../screenshots/issue-56-cv-refresh-review/refresh-required.png) · [New exports ready](../../screenshots/issue-56-cv-refresh-review/exports-ready.png)

## Vacancy evidence in a new review

Building a review reads the current private vacancy archive and applies the current technology catalog to the saved descriptions and skill tags. A separate technology analysis run is optional. Only spellings with one catalog match enter the review. The previous stored review keeps its fingerprint and evidence when opened for inspection.

Run `node --test --test-concurrency=1 js/tests/cv-technology-review.test.js`. The previous service omitted `Postgres` from a first review and refused to build a new review after the catalog changed while an older analysis existed. The regression checks both cases, a newly saved spelling, and the exclusion of `NPM` as ambiguous. The Chromium CV scenario builds a review with the archive seeded and no standalone analysis receipt. These cases use local artifacts and make no provider requests.

## Dedicated editor for a bilingual review

Select **Open a separate CV editor** before preparing an approved About or workplace description change. The dedicated HeadHunter profile opens the exact CV. A workplace change still requires the existing numeric record ID. The owner chooses Save or Cancel in HeadHunter. A verified Save still makes the original bilingual review read-only and requires both fresh exports before further preparation.

The previous CV panel offered preparation in an existing browser. Its service returned HTTP 400 for a bilingual request to open a dedicated editor. The regression checks both Lino encodings, the recovered sign-in wait, cancellation, and the exact workplace identity. The foreground equivalent is `vacancies-cv-prepare --fingerprint=<review-fingerprint> --change-id=en:about --observe-save=true --open-editor=true`. The standalone `node experiments/issue-56/cv-prepare-observation-browser.mjs --dedicated` exercises the signed-in navigation, trusted native Cancel and Save, and a fresh review with the owner's edits. Independent Playwright MCP verifies one dedicated navigation, one trusted fixture Save, one fresh verification export and receipt recovery after reload at 390 px. The isolated server logs a missing favicon, and no page exceptions or overflow were observed.

[Previous review panel](../../screenshots/issue-56-cv-bilingual-editor/review-before.png) · [Dedicated editor selected](../../screenshots/issue-56-cv-bilingual-editor/review.png) · [Awaiting Save](../../screenshots/issue-56-cv-bilingual-editor/awaiting.png) · [Verified Save](../../screenshots/issue-56-cv-bilingual-editor/after.png)

## Approved bilingual changes during an application

Save a bilingual technology review that includes the search résumé. Open a vacancy whose reviewed spelling is added by one of the approved changes. The CV panel makes those changes available in a dedicated editor while the application stays open. It validates the saved bilingual fingerprint, original application evidence, current catalog and both exact CV exports. Workplace preparation also checks the existing native record. An owner Save still requires provider confirmation and fresh paired exports for the next local review.

The previous CV panel disabled reviewed preparation while the application owned the workspace. Run `node --test --test-concurrency=1 js/tests/application-resume-comparison.test.js`. The two regression cases cover both Lino encodings, a different application request, a spelling already present in the selected field, the mandatory dedicated slot and sign-in cancellation. These edits use the runtime that owns the active application and apply individually.

Run `node experiments/issue-56/application-bilingual-editor-browser.mjs` with `RUN_BROWSER_E2E=1`. Chromium verified the owner’s final About text in one fresh export while the original application remained open. Independent Playwright MCP also verified one owner Save, one fresh export, reload recovery and zero application clicks at 390 px. The isolated fixture logged an absent favicon and a browser cache error, with no page exceptions or horizontal overflow. [Previous disabled preparation](../../screenshots/issue-56-application-bilingual-editor/bilingual-before.png) · [Awaiting the owner's Save](../../screenshots/issue-56-application-bilingual-editor/bilingual-awaiting.png) · [Recovered Save](../../screenshots/issue-56-application-bilingual-editor/bilingual-saved.png)

## Rebuild the bilingual review with one paired export

After a verified Save, choose **Export both and rebuild review**. The job checks the exact stale review and selected CV hashes before opening the browser. After exporting both, it verifies the fresh artifacts and builds a draft from the current vacancy evidence and catalog. The new draft begins with an empty selection so each later native preparation still needs owner review. The previous review stays available if rebuilding fails. The completed export receipt distinguishes this failure from a failed download.

The CLI accepts `vacancies-resume-export --resumes=<russian-hash>,<english-hash> --formats=html --refresh-review=<stale-fingerprint>`. The original focused regression completed both downloads with no new review. Both Lino encodings now recover the new draft, the terminal receipt and the retained biography after restart. The CLI coverage refuses a mismatched pair before provider work and returns a failed replan receipt when the artifacts predate the Save. The existing separate export and build controls retain their original behavior. The focused set passed 54 tests each on Node and Deno.

Run `node experiments/issue-56/cv-prepare-observation-browser.mjs --replan --dedicated` with `RUN_BROWSER_E2E=1`. Chromium exercises the trusted native Save, exact paired refresh, retained owner edit and recovered draft. Independent Playwright MCP verified one native Save, one verification read, one paired export and a recovered draft without horizontal overflow or page exceptions at 390 px. The isolated fixture logged a missing favicon. [Previous stale review](../../screenshots/issue-56-cv-rebuild-review/before.png) · [Paired rebuild action](../../screenshots/issue-56-cv-rebuild-review/refresh-required.png) · [Draft after reload](../../screenshots/issue-56-cv-rebuild-review/review-rebuilt.png)

## Rebuild the pair while the application stays open

After an approved bilingual change is saved in the separate editor, **Export both and rebuild review** uses the confirmed preparation for the same open vacancy. The jobs service checks the exact request, vacancy, slot, saved review and selected CV pair before any provider read. The separate `cv-aliases` profile opens the selected account's résumé list and reports whether it needs sign-in. The original application stays available after the local draft is rebuilt.

Run `node --test --test-concurrency=1 js/tests/cv-technology-freshness.test.js`. Both Lino encodings reproduce the former busy response, reject a missing preparation with zero provider reads and recover the login and rebuilt receipts. Run `node experiments/issue-56/application-bilingual-editor-browser.mjs --rebuild` with `RUN_BROWSER_E2E=1` for the integrated Chromium fixture. It performs one trusted native Save, verifies the edited CV, stages the paired receipts, and checks that the original application retains zero interactions after two reloads. Pass `--rebuild-before` to capture the disabled control from the previous bundle.

Node and Deno passed 72 focused tests each. Playwright MCP independently verified one owner Save, one verification read, two paired receipts, and zero application clicks through reload at 390 px. The fixture logged a missing favicon and cache write errors during reload, with zero page exceptions or horizontal overflow.

The integrated scenario stages the paired export receipts. The separate `node experiments/issue-56/dedicated-resume-export-browser.mjs` check uses the production reader, the isolated profile lease and intercepted HeadHunter converter responses. It confirms two exact converter downloads and one detach while leaving the source page intact. [Before](../../screenshots/issue-56-application-paired-rebuild/paired-before.png) · [Rebuild available](../../screenshots/issue-56-application-paired-rebuild/paired-ready.png) · [Rebuilt draft after reload](../../screenshots/issue-56-application-paired-rebuild/paired-rebuilt.png)

## Approve the rebuilt draft during the same application

The rebuilt draft opens with an empty selection. Review the proposed changes, then choose **Save selected local review** while the original application stays open. The server verifies the completed paired export, the rebuilt draft fingerprint and the original application request. The operation saves the local review. Preparing another native change still requires a matching, approved change and a separate owner Save.

Run `node --test --test-concurrency=1 js/tests/cv-technology-freshness.test.js`. The previous branch returned a busy response for the matching approval in both Lino encodings. The regression checks explicit selection, refusal of an unrelated export or fingerprint, recovery of the original acknowledgement and refusal of a changed selection on replay. Node and Deno passed 72 focused tests each.

Run `node experiments/issue-56/application-bilingual-editor-browser.mjs --approve` with `RUN_BROWSER_E2E=1`. Chromium and Playwright MCP confirm that the local selection is recovered after reload and the original application remains open with zero clicks. At 390 px, the fixture reported a missing favicon and cache write error, with no page exceptions or horizontal overflow. Pass `--approve-before` to capture the disabled choice and Save action. [Earlier approval controls](../../screenshots/issue-56-application-review-approval/approval-before.png) · [Save selected local review](../../screenshots/issue-56-application-review-approval/approval-ready.png) · [Approved selection recovered](../../screenshots/issue-56-application-review-approval/approval-approved.png)

## Run the same review from the foreground CLI

At the `vacancies-application` prompt, run `cv-review` to read the saved review and see which approved changes match the active vacancy. Run `cv-prepare <review-fingerprint> <change-id> [record-id]` to open the dedicated editor and keep the prompt available. Inspect the prepared edit and press Save in the provider editor. Use `cv-status <preparation-id>` to check the Save receipt or `cv-stop <preparation-id>` to stop observation.

After the receipt confirms Save, run `cv-export-pair <preparation-id> [export-id]` and check its result with `cv-export-status <export-id>`. Set an export ID before starting if you want to recover the receipt when the start response is lost. After reopening the same application, use the same export ID for status. A receipt that was still running when the workspace stopped shows as interrupted. A completed receipt remains available. Use `cv-export-stop <export-id>` to stop an in-progress export owned by the application. After reviewing the rebuilt draft from `cv-review`, run `cv-approve <export-id> <change-id>[,<change-id>...]` to save the selected local changes. The application remains available at the same prompt.

Run `node --test --test-concurrency=1 js/tests/application-cv-command.test.js`. The foreground regression checks the applicable changes, zero provider reads before the owner's Save, two fresh exports, explicit approval, and clean session exit without entering or submitting the application.

Run `node --test --test-concurrency=1 js/tests/cv-technology-freshness.test.js` to exercise receipt recovery with a fresh foreground controller in both Lino encodings. The test starts the export outside that controller, refuses Stop from a different application request, URL, or browser slot, then recovers the exact completed receipt without repeating the provider read. Six parent regressions reproduced the refusal or rejected a caller-chosen export ID. Node, Bun and Deno each passed 21 focused checks, including ordinary export recovery and Stop.

## Recover a verified Save after disconnect fails

Run `node --test --test-concurrency=1 --test-name-pattern='a verified Save remains recoverable' js/tests/cv-prepare-owner-save.test.js`. The fixture verifies the owner Save and native readback, then fails the editor disconnect. The parent returned `jobs-cv-state` after trying to change the saved receipt to uncertain. The corrected receipt reports `saved` with the verified export and `jobs-cv-editor-release`. Replaying the same request through either Lino encoding returns that receipt after one editor run. The two parent cases failed. Node passed 23 focused preparation checks. Bun and Deno each passed the 11 owner Save checks.

## Review bilingual CV changes in a paused batch

Follow the current vacancy in a paced batch and pause the batch. The bilingual review can prepare a matching approved change in its dedicated editor. After the owner saves, the exact paired export and local approval use that vacancy's scope. Starting an export while the batch is running is refused before a provider read. A resume request is refused while the editor or paired exporter holds the workspace. The owner can resume the batch after that work finishes.

At the foreground batch prompt, run `status` to display the active vacancy and then `pause`. Use the same `cv-*` commands as in a single application. An export receipt is bound to the exact vacancy, browser slot and batch request that started it.

Run `node --test --test-concurrency=1 js/tests/application-cv-command.test.js js/tests/cv-technology-freshness.test.js`. Both Lino encodings reproduce the former busy response, refuse export during a running batch, refuse resume during paired export, and recover the same paused vacancy after local approval. The foreground regression exercises a simulated Save and paired export through the same command prompt with zero application submissions. Node and Deno passed 33 focused tests each.

Run `node experiments/issue-56/application-bilingual-editor-browser.mjs --batch` with `RUN_BROWSER_E2E=1`. Chromium and Playwright MCP verified one native Save, one verification read, two staged paired receipts, and recovered local approval with the batch still paused. The native application recorded zero clicks during the review. The previous published bundle displays disabled preparation controls even when the owner has paused the batch. [Earlier disabled controls](../../screenshots/issue-56-batch-cv-review/batch-before.png) · [Dedicated editor awaiting Save](../../screenshots/issue-56-batch-cv-review/batch-awaiting.png) · [Approval recovered at 390 px](../../screenshots/issue-56-batch-cv-review/batch-approved.png)

## Start the bilingual review during the application

The earlier CV workspace disabled both export selectors and the build action while a HeadHunter application was open. Both request encodings returned `jobs-busy` for the same operation. The CV workspace and foreground CLI now create a local draft from two selected saved exports while the originating application remains open. A paused batch can use the same commands for the vacancy it currently owns.

The pair must contain the exact English or Russian export recorded in the application's alias evidence. A different export of the same résumé is refused. The local selection and its fingerprint belong to that application request. Approve the selection explicitly before opening a native draft. Native Save and its verified readback remain separate owner actions.

In the CV workspace, start a HeadHunter application with a résumé-specific search URL, choose the saved Russian and English exports, and use **Build local review**. Select the intended changes and save the local review. The case study uses an isolated HeadHunter fixture.

```sh
node --test --test-concurrency=1 js/tests/application-bilingual-draft.test.js js/tests/application-cv-command.test.js js/tests/cv-technology-freshness.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/application-bilingual-draft-browser.mjs /tmp/bilingual-before --before
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/application-bilingual-draft-browser.mjs /tmp/bilingual-after
```

In the foreground prompt, use `cv-draft <ru-export-id> <ru-hash> <en-export-id> <en-hash>` and then `cv-approve-draft <review-fingerprint> <change-id>[,<change-id>...]`. The focused command tests cover both single applications and paused batches, including the later Save and paired rebuild in the fixture. Chromium and WebKit kept the selection after reload. The independent 390 px Playwright run recorded zero provider clicks, editor attachments, native saves or export reads for local review. Application-driven scheduling and authenticated HeadHunter remain open. [Run and source archive](data/application-bilingual-draft.tar.gz) · [SHA-256 manifest](data/application-bilingual-draft.tar.sha256.json)

| Earlier read-only controls                                                                                                           | Explicit pair ready for review                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| ![Both exports and the build action are disabled](../../screenshots/issue-56-application-bilingual-draft/bilingual-draft-before.png) | ![The selected pair enables the build action](../../screenshots/issue-56-application-bilingual-draft/bilingual-draft-ready.png) |

## Observe the owner's already-open About draft

Open the reviewed CV's About editor in HeadHunter and make any intended edits. In CV Sync, enable native Save verification, select the matching browser and use **Observe Save in open About draft** for the approved language. With the dedicated editor selected, the application attaches to the saved tab in that profile. The application-specific alias panel also accepts a named separate slot. The earlier preparation stopped with `jobs-cv-draft` when it found the open field.

Run `vacancies-cv-prepare` with the selected About change and both `--observe-save=true` and `--observe-existing=true`. Add `--open-editor=true` to attach to the dedicated editor. During a foreground application or paused batch, use `cv-observe-existing <review-fingerprint> <ru|en>:about`. The selection and browser scope are checked before observation. The observer retains the original native field and leaves focus, text and browser navigation under the owner's control. Stop waiting to release observation while leaving the draft open.

Chromium and WebKit refused a different CV, armed and stopped the exact draft through both Lino formats, then confirmed the final owner text in a fresh export after one trusted native Save. Reload recovered the receipt. Node, Bun and Deno each passed 16 focused checks. An independent Playwright MCP run at 390 px observed the same outcome, including zero navigation, Save or export read before the owner clicked. MCP reported a loopback asset cache-write error during reload. Authenticated HeadHunter and the remaining orchestration stay open under HH03 and HH19. [Pinned reference behavior](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/cv-alias-sync.mjs#L65) · [Run and source archive](data/cv-existing-about.tar.gz) · [SHA-256 manifest](data/cv-existing-about.tar.sha256.json)

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/cv-existing-about-browser.mjs /tmp/cv-existing-before --before
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/cv-existing-about-browser.mjs /tmp/cv-existing-after
node --test --test-concurrency=1 js/tests/application-cv-command.test.js js/tests/cv-prepare-owner-save.test.js js/tests/cv-prepare-controls.test.js
```

| Earlier preparation                                                                         | Waiting for the owner's Save                                                                        | Verified fresh export                                                                             |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| ![Existing draft refused](../../screenshots/issue-56-cv-existing-about/existing-before.png) | ![Existing draft observed](../../screenshots/issue-56-cv-existing-about/existing-awaiting-save.png) | ![Owner's final edits confirmed](../../screenshots/issue-56-cv-existing-about/existing-saved.png) |

## Observe the owner's already-open workplace draft

Open the reviewed workplace in HeadHunter and enter the intended description. In CV Sync, select native Save verification, enter the exact workplace record ID, and choose **Observe Save in open workplace draft**. The earlier preparation returned `jobs-cv-baseline` for the modified draft. The observer checks the saved workplace against the approved technology review before recording that it is ready. The owner retains control of the open field and clicks native Save when ready.

Run `vacancies-cv-prepare` with the selected workplace description, its `--record-id` and both `--observe-save=true` and `--observe-existing=true`. The foreground application or paused batch accepts `cv-observe-existing <review-fingerprint> <change-id> <record-id>` for an approved bilingual review.

Chromium and WebKit refused an incorrect record ID and a mismatched saved workplace, preserved the matching open field and focus, and recovered the receipt after reload. The fixture recorded one owner Save and its expected return to the résumé, and confirmed the final description in the saved export. An independent Playwright MCP run at 390 px found no horizontal overflow and recovered the same receipt after reload. The fixture recorded three baseline reads before Save and three readback requests afterward. The app browser reported a missing loopback favicon and a cache-write error during reload. Authenticated HeadHunter remains open under HH03 and HH19. [Pinned reference behavior](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/cv-alias-sync.mjs#L65) · [Run and source archive](data/cv-observe-workplace.tar.gz) · [SHA-256 manifest](data/cv-observe-workplace.tar.sha256.json)

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/cv-observe-workplace-browser.mjs /tmp/cv-workplace-before --before
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/cv-observe-workplace-browser.mjs /tmp/cv-workplace-after
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node js/tests/e2e-cv-technologies-browser.mjs
```

| Earlier preparation                                                                                       | Waiting for the owner's Save                                                                             | Verified fresh export                                                                                       |
| --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Existing workplace draft refused](../../screenshots/issue-56-cv-observe-workplace/workplace-before.png) | ![Open workplace draft observed](../../screenshots/issue-56-cv-observe-workplace/workplace-awaiting.png) | ![Owner workplace edits confirmed](../../screenshots/issue-56-cv-observe-workplace/workplace-confirmed.png) |

## Retry the same application review draft

The [pinned alias worker](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/cv-alias-sync.mjs)
compares the observed spellings, saved snapshots and pending requests before
starting another review pass. In this application flow, retrying **Build local
review** previously changed the draft fingerprint and cleared checked changes
even with the same inputs.

A retry now returns the same still-unapproved draft when the application,
catalog, exact saved résumé pair and observed spellings match. The browser
keeps the owner's current checks. An explicit rebuild after approval can
still start a new draft. If the vacancy archive adds a spelling before an
approval, approval is held until the owner builds and reviews the new draft.

The text and binary Lino tests compare both draft receipts and reproduce the
stale approval after adding an observed spelling to the private fixture
archive. The Chromium and WebKit fixture reviews check the 390 px control,
local approval and reload with zero application submissions or editor
attachments. The earlier browser state drops the check with the same server
receipt. The fixture captures that state with `--before-repeat`.

Playwright MCP independently verified the same fingerprint and checkbox
after a second build at 390 px. Local approval recovered after reload.
The fixture reported zero application clicks, native Saves, export reads or
editor attachments and closed all of its browser sessions.

The mandatory `application-bilingual-draft` browser entry runs that check
in its own budget. The [previous workflow contract](https://github.com/link-foundation/meta-sovereign/actions/runs/47289636090/job/144895051770)
also expected two observation checks where four were registered. The contract
now accounts for both existing-editor checks and the separate retry check.
[Logs and source](data/application-bilingual-repeat.tar.gz) · [SHA-256 manifest](data/application-bilingual-repeat.tar.sha256.json)

## Arm the paired refresh before saving

In an active application or paused batch, open the approved bilingual CV change.
Select **Export both CVs and rebuild the review after Save** in the preparation panel. For
the foreground CLI, add `--refresh=<export-id>` to `cv-prepare` or
`cv-observe-existing`. The selection defaults to off. The paired refresh waits
for fresh verification of the owner’s native Save and for the dedicated editor
lease to release. It then exports the original two CVs and prepares a local draft
with no approved changes selected.

Use the preparation status to check dispatch. In the web panel, open the paired
export receipt before reviewing the rebuilt draft. In the CLI, use
`cv-export-status <export-id>` and the same application scope. Reloading can
recover the receipt without starting a new export. If the editor cannot
disconnect, the preparation retains the verified Save and reports that the
scheduled refresh failed.

The foreground tests cover both Lino encodings with a single application and a
paused batch. The browser check clicks the owned fixture’s native Save, verifies
one saved snapshot and two paired reads, then reloads and explicitly approves a
local selection. The fixture records zero application writes.

[Arm the refresh](../../screenshots/issue-56-application-refresh-after-save/refresh-armed.png) ·
[Open the paired export receipt](../../screenshots/issue-56-application-refresh-after-save/refresh-ready.png) ·
[Review the rebuilt draft](../../screenshots/issue-56-application-refresh-after-save/refresh-rebuilt.png) ·
[Verify local approval after reload](../../screenshots/issue-56-application-refresh-after-save/refresh-approved.png)

## Update a paired draft after new vacancy evidence

A paired export can finish before another vacancy is collected. To reproduce the
earlier behavior, finish the paired export, add a newly observed spelling to the
saved vacancy archive, and approve a change in the earlier draft. The earlier
server accepted the stale fingerprint because it checked vacancy spellings for
initial application drafts only.

Approval now checks current canonical spellings before saving a new selection.
Choose **Update draft from saved vacancy evidence** to rebuild a paired draft
from its same two verified exports while the originating application remains
open. For the foreground CLI, use `cv-replan <export-id>` and then
`cv-approve <export-id> <change-id> <review-fingerprint>` with the updated
fingerprint. The same evidence produces the same draft on retry. A changed
draft starts with no changes selected and reload preserves its association with
the paired receipt.

The regression covers single applications and paused batches in both Lino
encodings. It refuses approval of the stale fingerprint and refuses a replan
requested through another application. The same two exported files supply the
updated draft, and there are zero additional provider reads or application
writes. The hosted Chromium and WebKit fixture exercises refusal, replan and
explicit local approval after reload.

[Earlier stale approval](../../screenshots/issue-56-application-paired-replan/refresh-before.png) ·
[Stale draft after refusal](../../screenshots/issue-56-application-paired-replan/refresh-stale.png) ·
[Updated draft after reload](../../screenshots/issue-56-application-paired-replan/refresh-replanned.png)

## Notice changed vacancy evidence before approval

With a paired draft open, select an intended change and add a new canonical
spelling to the saved vacancy archive. The earlier browser kept Approve
enabled until the owner clicked and the server refused it. The paired draft
now checks saved evidence when the view is visible, repeats every 30 seconds,
and checks again when the tab becomes visible. When evidence changes, the view
keeps the existing selection visible and holds approval until the owner
chooses **Update draft from saved vacancy evidence**. If the stored draft was
replaced, the owner can reload it.

The foreground command `cv-evidence <export-id> <review-fingerprint>` returns
the exact fingerprint and `current`, `stale` or `superseded`. The evidence check
reads the saved catalog and vacancy archive. It makes no provider request.
Approval still validates the current evidence and exact exports at commit time.

[Hosted Chromium shard 2](https://github.com/link-foundation/meta-sovereign/actions/runs/47302195620/job/144939103083)
timed out waiting for the stale-evidence notice. Job log lines 2885–2910
identify the paired browser scenario. A visibility event could arrive while
the previous read was pending and be dropped until the 30-second poll.
The focused regression holds a completed `current` response in flight,
changes the saved vacancy, dispatches another visibility event, and releases
the response. The parent reproduces the hosted timeout. The view now
coalesces overlapping visibility events into one immediate follow-up read.
Chromium and WebKit verified that the warning appears, approval is held,
the selection survives, and the draft can be rebuilt and approved explicitly.
The scenario recorded one owner Save, one readback, two paired exports,
and zero application writes.

[Earlier draft after the dropped event](../../screenshots/issue-56-application-evidence-race/refresh-before.png) ·
[Warning after the follow-up read](../../screenshots/issue-56-application-evidence-race/refresh-stale.png) ·
[Rebuilt draft](../../screenshots/issue-56-application-evidence-race/refresh-replanned.png)

The owned fixture passed in Chromium, WebKit and independent Playwright MCP
at 390 px. Each verified one owner Save, one readback, two paired exports,
explicit approval after reload and zero application writes. The independent
browser logged a missing fixture favicon.

[Earlier enabled Approve](../../screenshots/issue-56-application-paired-evidence/refresh-before.png) ·
[Evidence warning before approval](../../screenshots/issue-56-application-paired-evidence/refresh-stale.png) ·
[Updated draft after reload](../../screenshots/issue-56-application-paired-evidence/refresh-replanned.png)

### Keep the rebuilt approval tied to its export

Before the scope check, a standalone review request could replace the approved
selection after the application closed. An application-bound review now requires
its paired export even when a caller supplies the exact current fingerprint.
The web review shows the approved selection as read-only after closing the
application. A separately built standalone review still supports local approval.

The regression reproduced HTTP 200 on the earlier revision across both Lino
encodings, for a single application and a paused batch. The same calls now
return HTTP 409 and leave the previously approved selection intact. Chromium
verified the editable earlier selection and the read-only corrected selection
at 390 px.

[Editable selection after close](../../screenshots/issue-56-application-paired-approval-scope/approval-before.png) ·
[Approved selection stays read-only](../../screenshots/issue-56-application-paired-approval-scope/approval-after.png)

## Verify a Save for a reviewed workplace update

Open CV, load the saved résumé and its workplace, enter the existing native
record ID, review the field diff, and approve it. Choose **Prepare and verify
your HeadHunter Save**. The foreground equivalent is
`vacancies-cv-prepare --review-kind=workplace --change-id=en:workplace --fingerprint=<approved-fingerprint> --record-id=<existing-id> --observe-save=true`.
The earlier API returned HTTP 400 for this request in both Lino encodings and
the CV review offered only draft preparation.

The observer checks the reviewed record before attaching, then prepares the
native field values. It reads the saved workplace and résumé membership before
arming Save. The owner uses the actual HeadHunter Save control. The receipt
requires a fresh saved workplace and fresh exports, and identifies whether the
owner kept the complete proposal. A separate experience review handles its own
native workflow. Add, copy and detach use their dedicated review and readback.

The focused browser check uses an isolated HeadHunter fixture with a single
selected résumé. It changes all nine workplace fields, checks zero native
writes before Save, then confirms one owner click and two fresh exports in each
run. One case preserves the proposal. The other changes the position before
Save and verifies that the receipt distinguishes the owner's revision. Both
cases recover the same receipt after reload. Chromium and WebKit passed the
check at 390 px. Both Lino encodings also reject an unrelated record before
browser admission, and the foreground CLI reports an armed draft and a distinct
cancellation. An independent 390 px Playwright run confirmed the same receipt
after reload, with one owner Save and two exports. It logged a favicon 404 and
a transient loopback asset cache-write error while all assertions passed.
Authenticated provider verification remains open.

[Browser check](../../../js/tests/e2e-cv-workplace-save-browser.mjs) ·
[Before](../../screenshots/issue-56-cv-workplace-save/review-before.png) ·
[Awaiting Save](../../screenshots/issue-56-cv-workplace-save/awaiting-owner-save.png) ·
[Confirmed proposal](../../screenshots/issue-56-cv-workplace-save/confirmed-reviewed-draft.png) ·
[Confirmed owner revision](../../screenshots/issue-56-cv-workplace-save/confirmed-owner-revision.png)

## Queue a reviewed workplace update

Approve an existing workplace update and choose **Queue approved edit**.
The CV workspace lists pending requests for the selected browser slot. Choose
**Prepare queued edit** and review the draft in HeadHunter before using its
Save control. The foreground commands are `vacancies-cv-workplace-queue-add
--fingerprint=<approved-fingerprint>`, `vacancies-cv-workplace-queue`, and
`vacancies-cv-workplace-queue-prepare --fingerprint=<approved-fingerprint>`.

The private queue keeps one entry per approved fingerprint and browser slot.
Adding a request reads the verified export and stores the intent without
opening HeadHunter. Preparation checks the same reviewed record and saved
baseline again. It records the attempt before opening the native editor. The
queue recovers its status from that attempt's receipt. A native Save verified
with the reviewed fields completes the exact entry. Cancellation, uncertainty,
and saving revised fields leave it pending. This follows the pinned
[owner-requested edit queue](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/cv-edit-queue.mjs).

The parent regression found no queue action in the approved workplace panel.
Focused tests reopened a secret-wrapped Lino archive before and after the
confirmed Save, rejected a different request's receipt and a cross-site read,
and checked cancellation and owner revisions through the CLI and both Lino
encodings. Chromium and WebKit replayed approved and revised saves in owned
fixtures. Each case verified zero provider writes before the native Save, one
owner Save, two fresh exports and the correct queue state after reload.
An independent 390 px Playwright run recovered the pending entry, confirmed
one owner Save with two exports, and recovered the completed entry after a
second reload.
Scheduling and authenticated HeadHunter verification remain open.

[Queue regression](../../../js/tests/cv-workplace-queue.test.js) ·
[Earlier approved review](../../screenshots/issue-56-cv-workplace-queue/queue-before.png) ·
[Pending after reload](../../screenshots/issue-56-cv-workplace-queue/queue-recovered.png) ·
[Reviewed Save completed](../../screenshots/issue-56-cv-workplace-queue/queue-confirmed.png) ·
[Owner revision stays pending](../../screenshots/issue-56-cv-workplace-queue/queue-pending-after-owner-revision.png)

## Verify Save in an already-open queued draft

When the exact reviewed draft is open in HeadHunter, choose **Verify Save in
open draft** on its queue entry. The foreground command uses
`vacancies-cv-workplace-queue-prepare --fingerprint=<approved-fingerprint>
--observe-existing=true`. The process checks the native record, the selected
résumé, and the complete reviewed fields in the current form. It corroborates
the original reviewed baseline and résumé membership from saved provider
readback. Only the owner's native Save and its confirmed exports advance the
queue. Observation leaves the current tab and draft in place.

The parent service treated the observation request as ordinary preparation, and
the parent UI offered only **Prepare queued edit**. The browser test prepares
the reviewed draft, introduces a different owner value, and verifies that the
observer refuses it without changing fields or navigating. It then restores
the reviewed value, observes the open draft without typing or navigation,
confirms one native owner Save, and recovers the completed queue item after
reload. Replaying a request ID in a different mode is refused.

Chromium and WebKit passed the browser regression at 390 px. An independent
Playwright run recovered the open draft after reload and recorded zero
navigation and Save calls during observation, followed by one native Save
and two fresh exports. It recovered the completed queue item after another
reload. The browser logged a favicon 404 and a loopback asset cache-write
error. The fixture reported zero errors.

[Parent queue](../../screenshots/issue-56-cv-workplace-queue-open/open-draft-before.png) ·
[Open draft observation](../../screenshots/issue-56-cv-workplace-queue-open/open-draft-observed.png) ·
[Recovered verification](../../screenshots/issue-56-cv-workplace-queue-open/open-draft-confirmed.png)

## Prepare the oldest pending workplace edit

When two approved edits are queued in the same browser slot, the CV workspace
offers **Prepare queued edit** and **Verify Save in open draft** on the first
pending entry. Later entries show **Waiting for an earlier edit**. An edit
that was cancelled or saved with revised fields remains first. When the
owner Saves the exact reviewed fields and fresh provider exports confirm
them, the next entry becomes available. The next editor waits for the
previous observer to release the browser.

The foreground command `vacancies-cv-workplace-queue-prepare --next=true`
selects the same oldest pending entry. `--observe-existing=true` remains
available for an exact open draft. Replaying a request ID returns the same
entry and receipt even after the next entry becomes available. An explicit
`--fingerprint` can select an individual entry for manual recovery.

The parent showed preparation controls on both pending entries. A separate
regression reproduced `jobs-cv-busy` when an ordered request started after
the previous Save was recorded but before its editor detached. The focused
checks cover archive reopen, stale selection refusal, CLI operation, both
Lino encodings and release of the native editor before admitting the next
request.

Chromium and WebKit verified both outcomes at 390 px. The owner performed
one native Save per case. The next edit became available after an exact Save.
It kept waiting after a revised Save, including after reload.

An independent 390 px Playwright run confirmed the waiting row before Save
and the next action after reload. The fixture recorded one owner Save,
two fresh exports and zero errors. The browser logged a favicon 404 and a
transient loopback asset cache-write error.

[Earlier queue controls](../../screenshots/issue-56-cv-workplace-queue-order/queue-order-before.png) ·
[Next edit available](../../screenshots/issue-56-cv-workplace-queue-order/queue-order-advanced.png) ·
[Revised Save keeps the next edit waiting](../../screenshots/issue-56-cv-workplace-queue-order/queue-order-held.png)

### Verify an already queued edit through its queue

Approve and enqueue an existing workplace edit. The earlier preview still
offers **Prepare and verify your HeadHunter Save**. That action can start a
Save observer whose receipt is absent from the queue. An exact native Save
through this route leaves the queue item pending.

The direct action now holds new Save observation for that same queued plan.
Use **Prepare queued edit** or **Verify Save in open draft** to register the
receipt with its queue item. Plain draft preparation remains available for a
standalone queued edit, including when the owner wants to inspect the draft
before arming the observer. An exact earlier request can still replay.

The parent regression reproduces the admitted observer. Node checks cover
both Lino formats, the foreground CLI, replay, and the existing paired order.
Chromium and WebKit verify the disabled direct action, owner Save, and the
pending queue state after a revised Save. An independent phone-width
Playwright run verified the plain preparation control stayed available and
the saved queue receipt survived reload with one owner Save and two exports.

[Earlier direct verification control](../../screenshots/issue-56-cv-workplace-queue-admission/before.png) ·
[Verification through the queue](../../screenshots/issue-56-cv-workplace-queue-admission/after.png)

## Withdraw a pending workplace edit

When an owner saves revised workplace fields, the original exact review stays pending. The earlier workflow kept that edit at the front of the queue, holding the next edit even when the owner had moved on or the original export no longer matched. The browser regression reproduced this by queueing two edits, saving different fields for the first, confirming the native export, and trying to withdraw the original review. The previous browser bundle had no withdrawal control. The previous route returned an unsupported wire response for the action in both Lino formats.

CV Sync now offers **Withdraw queued edit**. An inactive pending item leaves scheduling but stays visible with its exact reviewed fields and any previous preparation receipt. Withdrawing a bilingual edit withdraws both pending counterparts together. After a verified English Save, only the pending Russian edit can be withdrawn, and its English Save remains recorded. Any active preparation or observation holds withdrawal. The action changes the private queue and makes zero provider writes.

```sh
meta-sovereign vacancies-cv-workplace-queue-withdraw --fingerprint="$fingerprint"
node --test --test-concurrency=1 js/tests/cv-workplace-queue.test.js js/tests/cv-workplace-fields.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/cv-workplace-save-browser.mjs --withdraw
```

The trusted POST `/api/vacancies/cv-workplace-queue-withdraw` takes the same fingerprint and optional browser slot in both Lino encodings. Replaying a withdrawal returns the original withdrawn state. A withdrawn plan cannot start another queue attempt. Use a new review to queue a subsequent edit.

The 25 focused Node checks cover private queue state, both Lino encodings, the foreground CLI, active-observer refusal and paired withdrawal before and after the first Save. Chromium and WebKit verify that a revised owner Save stays available after withdrawal and reload, while the next edit becomes actionable. Independent Playwright MCP verifies the same queue transition and reload at 390 px before any editor opens, with zero native Saves, zero snapshots and zero page errors.

| Before                                                                                                                          | After                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ![The later edit waits behind the original pending review](../../screenshots/issue-56-cv-workplace-queue-withdrawal/before.png) | ![The original review is withdrawn and the later edit is available](../../screenshots/issue-56-cv-workplace-queue-withdrawal/after.png) |

## Give reviewed workplace edits priority over alias maintenance

The [pinned experience requirements](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/docs/requirements/experience-sync.md#L70-L73)
give reviewed workplace edits priority. A new standalone alias preparation used
to reach the native editor with a reviewed workplace edit pending in the same
browser slot. The service now serializes that admission with queue operations.
An accepted request ID can still replay its receipt. A revised or cancelled
attempt keeps the hold in place until the exact reviewed fields are saved and
the native editor releases the slot.

The Node regression reproduced the missing rejection and passed after the
change. Focused Node, Bun and Deno checks covered exact replay and release after
Save. Both Lino encodings returned HTTP 409 with `jobs-cv-workplace-pending` for
an unadmitted request. Chromium and WebKit verified the hold and release at
390 px.

An independent Playwright MCP run queued the edit in one client. The other
client submitted from an older view, received HTTP 409, cleared its unadmitted
request ID and displayed the hold. After one synthetic native owner Save and
two fresh exports, the hold cleared and stayed clear on reload. The fixture
reported zero JavaScript errors. The browser also logged the expected HTTP 409,
a favicon 404 and transient loopback asset cache-write errors.

[Alias action before the fix](../../screenshots/issue-56-cv-workplace-queue-priority/maintenance-before.png) ·
[Alias action waiting for the reviewed edit](../../screenshots/issue-56-cv-workplace-queue-priority/maintenance-paused.png) ·
[Alias action available after verified Save](../../screenshots/issue-56-cv-workplace-queue-priority/maintenance-released.png)

## Verify the English workplace Save before preparing Russian

The owner can pair two approved workplace edits from either language in the CV
review. Both entries commit together. Their original exports must identify one
unambiguous counterpart by workplace and dates, with distinct native record IDs
and résumé hashes in the same slot. A repeat with the two reviews reversed
recovers the same pair. A conflicting or partially queued pair leaves the
archive intact.

The English row comes first and the Russian row waits for the exact English
owner Save and editor release. The service enforces that order for both queue
selectors and refuses a new standalone preparation of a queued review. The
foreground CLI uses `vacancies-cv-workplace-queue-add --fingerprint=<review>
--counterpart-fingerprint=<other-review>`. Both Lino encodings accept the same
review identifiers.

Reproduce the original missing pair flow with the `--before` option on
`experiments/issue-56/cv-workplace-save-browser.mjs --pair`. The focused
browser fixture uses two native records, saves English as the owner, reloads,
then saves Russian as the owner. It validates the Russian record, résumé context,
and fresh export after the final reload. The Russian list initially served
UTF-8 bytes without a charset, which the browser decoded as legacy text. The
corrected fixture declares UTF-8 and preserves the selected résumé context when
opening either record. It also exposes the same city ID under the corresponding
English and Russian names so each saved export can be verified.

The focused checks passed in Node, Bun and Deno. Both Chromium and WebKit
verified two synthetic owner Saves at 390 px. An independent Playwright MCP run
recorded two editor attachments, two Saves, two fresh exports and zero page
exceptions. Chromium logged one transient loopback asset cache-write error.

[Earlier review](../../screenshots/issue-56-cv-workplace-queue-pair/pair-before.png) ·
[Russian edit waiting](../../screenshots/issue-56-cv-workplace-queue-pair/pair-queued.png) ·
[Russian edit available after English Save](../../screenshots/issue-56-cv-workplace-queue-pair/pair-russian-ready.png) ·
[Both native Saves verified](../../screenshots/issue-56-cv-workplace-queue-pair/pair-saved.png)

[Queue and language order in the pinned requirements](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/docs/requirements/experience-sync.md#L70-L73)

## Refresh a standalone review after new vacancy evidence

Save an approved bilingual review and record a new spelling for a known
technology in the vacancy archive. The earlier CV screen offers the native
preparation and has no refresh action for that review. The Chrome fixture
reproduces this with `experiments/issue-56/cv-technology-evidence-browser.mjs
--before` against the previous web bundle.

The CV screen checks current evidence against the saved review. A change holds
new preparation and leaves passive observation of an already-open draft
available. Updating creates a draft from the same exact Russian and English
exports and the current catalog and vacancy spellings. The draft begins with
an empty selection. A replay of the request recovers the draft by its preceding
fingerprint. An evidence check with an older fingerprint reports that the
review was superseded. The foreground commands are
`vacancies-technology-review-evidence --fingerprint=<review>` and
`vacancies-technology-review-replan --fingerprint=<review>`. Both Lino encodings
use the same fingerprint and browser slot.

The focused Node tests passed all 65 cases, including evidence refresh,
preparation admission, both Lino encodings and the existing application flows.
Chromium and WebKit verified the hold, draft refresh and reload at 390 px with
zero provider reads. An independent Playwright MCP run also verified that
observation remained available and the refreshed selection stayed empty after
reload. That run logged one transient asset cache-write error on loopback.

The workplace description uses the same hold. With an approved description and
record ID `123`, the earlier screen enables **Prepare description** after a
vacancy spelling changes. The focused browser regression reproduces that
state with the earlier bundle. Chromium and WebKit verify that preparation is
disabled, observation of an existing native draft stays available, and
refreshing leaves the new review unselected. The fixture records zero
provider reads.

[Earlier workplace controls](../../screenshots/issue-56-cv-workplace-vacancy-evidence/before.png) ·
[Workplace preparation held](../../screenshots/issue-56-cv-workplace-vacancy-evidence/after.png)

[Earlier CV screen](../../screenshots/issue-56-cv-technology-evidence/previous-review-still-offers-native-preparation.png) ·
[Approval held for refreshed evidence](../../screenshots/issue-56-cv-technology-evidence/stale-review-held-for-refresh.png) ·
[New draft awaiting approval](../../screenshots/issue-56-cv-technology-evidence/new-draft-awaits-owner-approval.png)

[Vacancy-triggered audits in the pinned requirements](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/docs/requirements/experience-sync.md#L25-L31)

## Rebuild a standalone pair after an owner Save

Open the dedicated editor from an approved standalone bilingual CV review. The
earlier screen lets the owner observe Save but gives them no way to arm the
paired refresh. The Chromium fixture reproduces the missing control with
`experiments/issue-56/cv-standalone-save-refresh-browser.mjs --before` against
the earlier web bundle.

Enable the refresh before preparing a selected CV change. The owner can revise
the native draft or cancel it. A cancellation leaves the approved review in
place. The paired export starts after the exact owner Save is verified and the
editor releases. It rereads both original résumé identities and builds a new
draft with an empty selection. The new draft retains the owner's revision. The
same preparation and export receipts remain available after reload.

The foreground command supports `vacancies-cv-prepare --observe-save
--fingerprint=<review> --change-id=en:about --refresh-export-id=<request>`. It
stays open through the paired export and reports the rebuilt review in the
export receipt. Both Lino encodings can follow the same request IDs.

The focused Node run passed 73 tests. Chromium and WebKit verified cancellation,
a single owner Save, recovery and an empty selection at 390 px. The separate
Playwright MCP run verified zero paired reads before Save, one Save, one paired
read after release and retention of the owner's revision. It logged a missing
fixture favicon and a transient loopback asset cache-write error.

[Earlier standalone editor controls](../../screenshots/issue-56-cv-standalone-save-refresh/earlier-standalone-preparation.png) ·
[Paired refresh armed](../../screenshots/issue-56-cv-standalone-save-refresh/refresh-armed-before-save.png) ·
[New draft after the owner Save](../../screenshots/issue-56-cv-standalone-save-refresh/fresh-draft-after-owner-save.png)

## Keep vacancy browsing available during a standalone CV review

A vacancy search previously held the main Jobs browser and refused admission
to the standalone editor. The focused service regression holds a search open,
arms the exact approved standalone change, verifies the owner Save and begins
its export while that search remains active. A second search succeeds while
the paired export is held. A competing write to the bilingual review is refused
until the export finishes.

The standalone dedicated editor and the exact paired refresh use the same
separate alias profile. Search, vacancy collection and application browsing
can continue in their owned Jobs profile while the editor is open. The editor
releases before the paired export acquires the alias profile. Application
scoped edit and export operations still use their original request checks.

The focused Node run passed 53 existing and new checks. Chromium and WebKit
verified one routed vacancy search while the provider draft waited for the
owner. Playwright MCP repeated the sequence at 390 px, recorded zero search
page clicks, one owner Save and one paired export, then verified the owner's
revision in a new draft after reload. It logged two fixture-only resource
errors, a missing favicon and a transient loopback asset cache-write error.

## Audit new vacancy evidence on the server

Start the owning server with `CV_ALIAS_AUDIT_BROWSER_SLOT=jobs` to check the
standalone bilingual review in that exact browser slot at startup and every
30 seconds. Set the value to the slot that holds the review. An unset
variable leaves the audit disabled. Embedded servers can configure
`vacancies.cvAliasAudit` with `{ browserSlot }` or use `null` to disable it.

The audit compares saved vacancy spellings and the saved technology catalog.
On a material change it builds a new unselected draft from the same two
private exports and links it to the previous review. It waits while the
workspace is locked, while a CV writer owns the review, or when a verified
owner Save requires a fresh export. Application-scoped reviews retain their
existing flow. The audit uses local records and leaves native browser
preparation, approval and Save under the owner's control.

The [server regression](../../../js/tests/cv-alias-audit.test.js) inserts a
vacancy spelling into a fixture with an existing approved review. The earlier
server leaves the approval unchanged. The configured server rebuilds one
draft, keeps its fingerprint stable on subsequent passes, and makes zero
provider or editor calls. Adjacent checks exercise disabled and locked
workspaces and shutdown while an evidence read is in flight.

### Let the server prepare one reviewed About change

With `CV_ALIAS_AUDIT_BROWSER_SLOT=jobs`, set
`CV_ALIAS_AUDIT_PREPARE_ALIASES=true` to let the server open one explicitly
selected About change from a current standalone review. The embedding
equivalent is `vacancies.cvAliasAudit` with `browserSlot` and
`prepareAliases: true`. Pending workplace edits take priority. If both About
changes are selected, the English change is prepared first. A workplace
description still requires its reviewed native record identity. Application
reviews stay in their own application flow.

The dedicated editor waits for the owner's native Save. The CV panel for the
configured Jobs slot shows the exact preparation and lets the owner stop
observation. A stopped preparation retains its receipt and the same review
cannot start another automatic attempt. A verified Save starts the paired
export after editor release and rebuilds an unselected review from the saved
CVs. Inspect the new review and approve any remaining change before another
automatic preparation can start.

#### Wait for unlock during automatic CV admission

The scheduler passes its workspace permission check through the CV queue
and rechecks it after the preparation record lookup, immediately before
admitting new work. If the workspace locks during either read, the review
stays pending and the maintenance timer can retry the same request ID after
unlock. An existing receipt remains available through the normal status path.

The [alias test](../../../js/tests/cv-alias-audit.test.js) pauses at the queue
status and preparation record reads. The
[workplace test](../../../js/tests/cv-workplace-queue.test.js) pauses after its
queue attempt has been recorded. Each parent case opens one editor with
permission withdrawn. The corrected service opens zero while locked, writes
no preparation record, and admits the same reviewed request once after unlock.
The fixtures use synthetic browser editors. Node passed 37 checks and Deno
passed 35 checks with two nested steps.
[Parent and corrected results](data/cv-maintenance-admission.tar.gz) ·
[SHA-256 manifest](data/cv-maintenance-admission.tar.sha256.json)

After a server interruption, the audit can reattach once to its exact
existing editor with a separate observation receipt. It leaves the original
interrupted receipt available and uses the same paired-export identity if
the owner Save is verified. Recovery reads the controlled field without
opening a new editor, typing into the draft or pressing Save. A missing
editor or another interruption remains available for manual recovery.

When new vacancy evidence arrives during that interruption, the audit
reattaches before it replaces the saved review. It holds that review while
the exact observer waits. A verified Save rebuilds it with both fresh CVs
and the latest vacancy spellings. If the owner cancels, the audit can
refresh the review locally from the unchanged CV pair. New editor
preparation still requires current evidence.

The focused regression previously saw no editor admission on an opted-in
server with a current approved review. The worker and server checks verify
that only one request is admitted for the same fingerprint, zero exports run
before owner Save, the paired export runs once and the new review retains the
owner's biography. Verification uses isolated provider fixtures.
The restart test seeds the durable awaiting-Save receipt without a running
editor worker, reads the interruption and verifies one passive observation
through the embedded server. It repeats the same flow with a vacancy
spelling that changed during the interruption. The earlier scheduler
replaced the stale review before admitting the observer. The focused worker
regression checks that the owner can still cancel and allow a local refresh.

```sh
node --test --test-concurrency=1 js/tests/cv-alias-audit.test.js js/tests/cv-technology-freshness.test.js
```

Chromium and WebKit verify both the owner Save and Stop paths in the mandatory
standalone CV browser group. Stopping and reloading preserves the stopped
receipt with zero Saves and zero exports. An independent Playwright MCP run at
390 px verified one owner Save, one paired export, release of the dedicated
editor and the retained biography in a draft with no selections.

[Earlier manual preparation](../../screenshots/issue-56-cv-standalone-save-refresh/earlier-standalone-preparation.png) ·
[Automatic preparation waiting for owner Save](../../screenshots/issue-56-cv-automatic-alias/awaiting-owner-save.png)

## Recover the paired export after a verified Save

An interruption can leave a verified owner Save in storage while the paired
export has no admission receipt. The audit previously stopped at the stale CV
pair and left the confirmed Save waiting for another owner action.

With automatic alias maintenance enabled, the server matches the same
standalone About review and its original preparation or observation receipt.
It uses the original export ID and the existing draft-safe browser checks. A
newly admitted export reads both CVs and rebuilds an unselected review. If the
export ID already has an interrupted receipt, the server preserves it for
review. Neither recovery repeats the native Save or enters the saved editor.

The restart regression persists a verified Save, starts a new service and
expects the original linked export to rebuild the pair. The earlier audit
left the refresh interrupted with zero export reads. A second fixture seeds
an already-admitted export and checks that recovery reports the interruption
with zero new provider reads.

### Recover a refresh explicitly armed by the owner

The audit originally looked up only the two IDs it generates for a review.
An owner-armed standalone preparation uses its own request and export IDs,
so a restart after verified Save left the paired refresh interrupted.

With alias preparation enabled, the server also checks the latest preparation
in the configured slot. The exact current reviewed fingerprint and selected
change must match. Recovery requires a verified Save in a dedicated editor
and reuses the recorded export ID. If this preparation is ineligible, the
audit still checks its earlier scheduled receipts. The audit preserves a
durably interrupted export and leaves application-bound receipts untouched.

Both restart cases failed on the parent. They now verify one paired read and
the rebuilt review for an export that had yet to be admitted, and zero
provider reads for an export with an interrupted admission. Both assert zero
editor preparations. Additional checks reject a different fingerprint, an
unselected change and an already-started refresh before finding the original
scheduled receipt. These tests use a saved-record fixture.

```sh
node --test --test-concurrency=1 --test-name-pattern='standalone maintenance recovers|maintenance skips the latest' js/tests/cv-alias-audit.test.js js/tests/cv-technology-freshness.test.js
```

### Restore an owner-started Save observer before refreshing

If the server stops before the owner clicks Save, the saved preparation holds
the reviewed field and the armed export ID. Previously the audit ignored this
receipt when the owner supplied the request ID. With new vacancy evidence, it
replaced the approved review while the native draft was still open.

With alias maintenance enabled, the server can attach once to the owner’s
existing dedicated editor when the interrupted receipt matches the current
review and selected field. A workplace uses the native record ID already saved
by the owner. The new observation has its own receipt and keeps the original
export ID. It attaches in place with zero navigation or edits. The paired export
waits for verified owner Save, then rebuilds the review from the two fresh CVs
and current vacancy evidence.

The restart regression reproduces the missing observer using a persisted About
receipt and changed vacancy evidence. It verifies zero reads before Save, one
paired export after Save and the owner’s revised biography in the rebuilt
review. The workplace test checks exact record identity and rejects an unselected
field, superseded review, missing résumé or export, application review, and an
observation already attempted. These checks use isolated fixtures.

The 390-pixel browser fixture seeds an owner-edited About draft and a persisted
Save observation. Before recovery, CV Sync shows the interrupted preparation
and no observer attaches. After recovery, it shows that it is watching for Save.
Chromium and WebKit verify one attachment to the existing tab, zero editor
launches or navigations by the observer, one owner Save and one paired export
under the original export ID. The rebuilt review keeps the owner's biography.
The fixture header declares a search input so it can also exercise new editor
preparation with the production draft guard enabled.

[Before recovery](../../screenshots/issue-56-cv-owner-observer/before.png) and
[while observing the recovered editor](../../screenshots/issue-56-cv-owner-observer/after.png).

```sh
node --test --test-concurrency=1 --test-name-pattern='explicitly armed standalone workplace|recover-owner-with-new-evidence' js/tests/cv-alias-audit.test.js js/tests/cv-technology-freshness.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/cv-owner-observer-browser.mjs
```

### Preserve a workplace used by multiple résumés during recovery

Review a workplace technology change for the English CV and open the exact
native draft. Select both the English and Russian CVs in the editor, then
start passive Save observation. The previous build reports that it is
watching for Save even though the review covers only one CV.

The observer now checks the selected CV in the open form and in a read of
the saved workplace without native checkbox preselection. A shared record
returns `jobs-cv-shared` before the observer can claim it is ready. Both
checks preserve the draft text and membership, with zero navigation, Save
clicks or snapshot updates. The same observer still arms for an exact
single-CV workplace. Copy and detach use their separately reviewed plans.

The focused Chromium and WebKit regression exercises shared live and saved
membership independently, and confirms that single-CV observation still
works. All three scenarios use the checked-in native fixture.

```sh
RUN_BROWSER_E2E=1 node experiments/issue-56/cv-alias-workplace-observer.mjs
```

[Before the membership check](../../screenshots/issue-56-cv-alias-workplace-observer/before.png)
and [after the observer preserved the draft](../../screenshots/issue-56-cv-alias-workplace-observer/after.png).

### Prepare a reviewed workplace with scheduled CV Sync

Enable standalone alias preparation on the selected CV Sync slot and approve a
workplace description in the saved technology review. Previously a review with
only a workplace selection received no scheduled preparation.

After confirming the dedicated résumé tab is idle, CV Sync reads the saved
workplace list and validates each candidate against the approved export. An
exact match must have the complete baseline and belong to just the reviewed
résumé. CV Sync records the resolved numeric ID before opening the draft.
Restart recovery can observe that exact editor in place using the original
export ID. An interruption without a recorded workplace ID cannot reattach.
The owner reviews and saves the draft in HeadHunter.

The scheduler regression failed before workplace-only selection was supported.
It now verifies admission and restart both with and without a durable ID. The
Chromium and WebKit fixtures verify the selected text, replayed receipt and
zero Save clicks. Shared membership, duplicate baselines and an owner draft
opened during discovery all stop before the browser navigates.

```sh
node --test --test-concurrency=1 --test-name-pattern='durable native identity' js/tests/cv-alias-audit.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/cv-alias-scheduled-workplace.mjs
```

## Retain verified Save after observer cleanup fails

The Save observer persists the exact preparation receipt after the native
readback and acknowledged snapshot write. It then removes its listeners
and releases the editor. If cleanup fails, the preparation still reports
the verified owner Save and records the editor release error. Reopening
the receipt reuses its original timestamp and export hashes.

The regression emits one owner Save for an exact About editor and makes its
observer reject on cleanup. The earlier preparation returned
`save-unconfirmed` even though the verified snapshot was already stored.
The current receipt matches the snapshot timestamp and checksum, preserves
the owner's revision flag and replays without attaching another observer.

```sh
node --test --test-concurrency=1 --test-name-pattern='observer cleanup failure' js/tests/cv-prepare-owner-save.test.js
```

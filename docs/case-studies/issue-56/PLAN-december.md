# December verification notes

See the [work plan](PLAN.md) for the full issue checklist.

### Review phone destinations in saved question patterns (QA04)

- [x] Reproduce an approved wildcard match after adding a plain international
      phone number. Preserve the visible destination in the shared review
      scanner and require fresh review across six provider plans.
- [x] Exercise Browser Chat review before and after the change. Verify an
      empty answer and disabled Send with zero provider clicks and sends.
      [Reproduction and screenshots](question-template-contact.md#review-a-phone-number-written-as-ordinary-text)
- [ ] Verify on the exact hosted revision and complete authenticated provider
      acceptance and the remaining QA04 cases.

### December 6 shared UI and Linux iteration checks

- [x] Reuse Link Foundation UI 0.7.0 for keyboard navigation in Connections
      and Chat, and for viewport indexing in the chat directory. `End`
      reproduced a missing focus and selection change on the previous bundle.
      The Chromium and WebKit regression exercises wrapping, `Home`, `End`,
      tab stops and the selected setup panel. [Before](../../screenshots/issue-56-connection-tabs-before.png) · [After](../../screenshots/issue-56-connection-tabs-after.png)
- [x] Mount the shared Progress control through the official React adapter for
      attachments, exports and boosts. Focused Chromium and WebKit checks and
      phone-width Playwright verify the existing appearance and live values.
      [Evidence](shared-progress.md)
- [ ] Shared dialog focus depends on visibility filtering and remains in the
      application. In Playwright Chromium, `tabbables()` included a
      `display: none` control and `trapFocus()` left focus outside the dialog.
      [Upstream reproduction](https://github.com/link-foundation/ui/issues/304) · [Chat migration](https://github.com/link-foundation/ui/issues/68)
- [ ] The shared Chat bubble renders raw custom delivery states in Chromium
      and accepts only a static label per state. The app preserves its own
      per-message delivery and retry text. The public data entry also bundles
      the renderer when imported for viewport indexing alone. [Delivery slot](https://github.com/link-foundation/ui/issues/306) · [Pure data entry](https://github.com/link-foundation/ui/issues/305)
- [x] Preserve the Windows and macOS test definitions and omit these platforms
      in PR #57 during iteration. Linux runs both browser engines and the
      Android emulator. A hosted `zizmor` scan flagged two template expansions
      after the desktop matrix moved to a job output. Both screenshot commands
      now pass the matrix label through the environment. [Audit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47689041673/job/146207459530)
- [x] Verify the full Deno partition contract against the matrix planner. The
      hosted contract used the old static YAML shape and failed on its missing
      `include` array. The assertion now checks every generated partition and
      the Intel runner overrides. [Failing contract](https://github.com/link-foundation/meta-sovereign/actions/runs/47690164209/job/146211169797)
- [ ] Diagnose the Windows Deno owner-attention timeout after the native matrix
      resumes. Log lines 25183–25214 show the unchanged five-second deadline
      expiring before any fixture phase was logged. Opt-in elapsed time traces
      now cover staging, import, localization and cleanup, and the Windows Deno
      workflow enables them. [Failed run](https://github.com/link-foundation/meta-sovereign/actions/runs/47618978433)

### December 6 hosted iOS document picker

- [x] Diagnose the export cancellation assertion. The job log reports a
      timeout at `DeviceFilesSmoke.swift:11` while querying for a `Button`.
      The same accessibility snapshot exposes a visible `Other` with label
      `Cancel` (downloaded log lines 4115 and 4150). Match the Files controls
      by accessibility label or identifier across element types. Swift syntax
      parsing passes locally. [Hosted iOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47618978386)
- [ ] Rerun the revised XCUITest through cancellation, save and file reopen on
      macOS. PR iteration currently pauses macOS and iOS. The full matrix can
      be restored using `CI_FULL_PLATFORM_MATRIX=1`. [CI operations](../../CI-OPERATIONS.md)

### December 5 Links Notation and runtime refresh

- [x] Reuse the published numeric correction in readable HTTP replies, text
      records and binary/text recovery. Verify all 27 focused checks in each
      runtime with the exact staged packages.
- [x] Verify the signed private-runtime checksums and a native Linux Screen
      cold and warm start. Rebuild the isolated production bundle.
- [ ] Verify the exact hosted revision and review the remaining registry
      changes. [Dependency evidence](dependency-updates.md#december-codec-and-toolchain-refresh)

### December 3 shared automation verification

- [x] Reproduce duplicate shared sends after restart and expired Telegram schedule recovery. Verify durable ownership in both Lino encodings with Node and Deno. [Receipts and regression results](hh-chat-send-restart.md).
- [x] Route held assignment notices through shared Forms attention and test exact-plan cleanup in both Lino encodings, Chromium, WebKit and the desktop dispatcher. [Reproduction and screenshots](forms-assignment-prerequisite.md#owner-attention-for-a-held-assignment).
- [x] Preserve assessment actions from imported HeadHunter negotiations, require review and reject stale approval. [Reproduction and screenshots](question-hh-assessment.md).
- [x] Preserve X URL entities from archive and API messages, require shared review and invalidate stale confirmation. [Reproduction and screenshots](question-x-links.md).
- [x] Verify X message receipts in text and binary Lino and automated history. Keep unknown delivery reserved and recheck saved consent before the transport write. [Reproduction and tests](x-dm-receipts.md).
- [x] Distinguish public X threads from private groups and guard stored legacy public addresses. Verify read-only history and ordinary private composition in the browser. [Reproduction and screenshots](x-public-chat.md).
- [x] Keep exact verified X delivery through live history refresh. Check current provider metadata, unrelated events and conflicting conversations through the normal storage wrappers. [Reproduction and tests](x-dm-receipts.md#refresh-an-acknowledged-message).
- [x] Read bounded DOCX body text from an explicitly selected assignment link through the shared owned attachment reader. Verify the original refusal, exact text and provenance, and incomplete or malformed document refusals. QA24 remains open. [Results](assignment-source.md#linked-word-documents).
- [x] Keep an added assessment, delivery request or meeting invitation out of wildcard and passive-notice approval. Verify the published-parent CLI/Lino failures, shared provider plans and the empty native reply at desktop and phone widths. [Reproduction and screenshots](question-template-requests.md#an-assessment-or-delivery-request-follows-an-approved-question).
- [ ] Check the exact hosted revision and finish the unchecked authenticated and platform criteria in the [inventory](reference-feature-inventory.md).

### Review instructions linked from an assignment source (QA24)

- [x] Reproduce a linked instruction document that contains another task link. Preserve visible labels and resolved destinations, and show that the existing single-document draft omits the linked requirements.
- [x] Expose finite read-only source inspection through the same owned browser, CLI and both Lino encodings. Let the owner select each additional document in order. Admit only links observed in a source already selected for the current review, and refuse a changed selection, incomplete read or exceeded text/document budget before drafting.
- [x] Carry each reviewed source through the private draft, the copy/employer checks, the model's instruction context and publication recovery. Show the captured documents in Forms and preserve the original single-source flow and previously saved drafts.
- [x] Verify parent failures, selected and unselected destinations, deeper selections, changed links, cycle and bound handling, both transports, and the Forms review with before/after screenshots. [Results and screenshots](assignment-source.md#review-additional-instruction-links).
- [x] Add an owner-reviewed transcription for an explicitly selected static PNG and bind it to the owned capture across Forms, CLI and both Lino encodings. Verify the parent refusal, changed-image refusal and private draft recovery. [Reproduction and screenshots](assignment-source.md#review-a-linked-image).
- [x] Preserve blank margins on bounded scanned PDF pages. Verify the previous refusal, pixel placement for all four quarter-turns, clip and size refusals, and the phone-width review with the exact source in the private draft. [Reproduction and screenshots](assignment-source.md#review-a-pdf-scan-with-blank-page-margins).
- [ ] Complete remaining image-only formats, transcription assistance, authenticated provider acceptance and native desktop notification verification for QA24.

### Review WhatsApp contact cards in pending turns (QA04)

- [x] Reproduce the omitted native mailbox and phone and the excluded shared preview when a bodyless card precedes a familiar question.
- [x] Preserve explicit website, mail and phone destinations, recover exact legacy website-only records from retained payloads and keep ambiguous destinations unverified. Present the card as shared review evidence without adding reply text.
- [x] Verify the unchanged answer, zero-send review hold, stale confirmation after a phone edit, both Lino encodings, CLI and production desktop and phone previews. [Reproduction and screenshots](question-whatsapp-links.md#contact-card-email-and-phone-review).
- [ ] Verify on the exact hosted revision and complete authenticated Cloud intake and the remaining QA04 provider cases.

### Saved WhatsApp Cloud webhook events (QA02, QA04, QA06)

- [x] Reproduce the zero-message import through the CLI, Lino and Connections, and the empty-success Cloud read without an event.
- [x] Validate and import native JSON files and pasted events with the existing archive entry points. Preserve contact destinations and provider sender identifiers while reporting zero inbound messages for status-only events.
- [x] Verify the online shared Preview and offline Chat, matching CLI and Lino records, malformed and oversized inputs, and the zero-send review hold. [Reproduction and screenshots](question-whatsapp-links.md#import-a-saved-cloud-webhook-event).
- [ ] Verify the exact hosted revision and authenticated Cloud delivery. Complete the remaining provider history and automation requirements.

### Overlap cold Windows Deno worker startup with release preparation

- [x] Preserve the exact failed Windows Deno shard and trace the 2,935 ms release preparation and 5,064 ms wait for the worker's first output.
- [x] Start the idle interpreter after binding the listener and load the accepted release through private IPC. Retain the snapshot verification, store ownership, and readiness budget.
- [x] Reproduce both regressions on the published parent and verify startup and teardown on Node, Deno and Bun. [Trace and replay](ci-windows-worker-start.md).
- [ ] Verify the exact hosted Windows Deno shard and full workflow.

### Signed WhatsApp Business Cloud messages (QA02, QA04, QA06)

- [x] Reproduce the missing handshake and signed ingestion on the published parent and compare Meta's callback contract.
- [x] Verify raw signatures, configured account and phone scoping, durable inbound admission, replay and deletion handling, and scoped failure with both Lino status encodings.
- [x] Verify the status receipt and retry, new message in Chat, and exact shared destination review on desktop and phone. [Reproduction and evidence](whatsapp-signed-webhook.md).
- [ ] Verify on the exact hosted revision and with an authenticated Meta business application and live phone delivery. Complete provider history.

### WhatsApp Business Cloud delivery receipts (QA02 and QA06)

- [x] Reproduce the local outgoing ID and the false sent indicator using the published adapter and bundle.
- [x] Keep the native message ID and API acceptance, bind signed statuses to the exact phone and recipient, and preserve newer confirmed states through duplicate or out-of-order receipts.
- [x] Verify shared Chat, Connections, CLI and both Lino encodings with one mock provider request. [Reproduction and evidence](whatsapp-delivery-receipts.md).
- [ ] Verify exact hosted workflows and live authenticated delivery, and complete the remaining provider history and question cases.

### Adaptive vacancy discovery recovery (HH02, HH03 and HH05)

- [x] Reproduce the published refusal after two identical blank search responses. Compare the pinned HeadHunter backoff.
- [x] Allow adaptive reloads only while the same exact discovery search remains continuously blank. Preserve acknowledged expiry, Stop, report bounds, and the foreground Search entry point.
- [x] Verify focused runtime checks, the Chromium and WebKit discovery receipt, and an independent Playwright MCP browser. [Reproduction and evidence](vacancy-search-adaptive-backoff.md).
- [ ] Verify exact hosted workflows and authenticated HeadHunter parity.

### Explain the observed résumé choice (HH02, HH08)

- [x] Reproduce the title-hint choice when an acknowledged native export in the same slot proves the preferred language.
- [x] Apply revision-matched native language proofs and preserve the explanation in discovery and suggested batch receipts.
- [x] Record focused transport and browser results for receipt explanation, legacy replay and confirmed proof. [Verification](latest-resume-discovery.md#explain-which-résumé-was-selected).
- [ ] Verify exact hosted workflows and authenticated HeadHunter parity.

### Acknowledged Forms closure during list refresh (QA24)

- [x] Preserve the hosted WebKit timeout and reproduce the visible open slot by holding the session list request after a real Close acknowledgement.
- [x] Remove the acknowledged session and free its controls while refreshing the list in the background. Keep actual close failures reviewable.
- [x] Verify the focused Chromium and WebKit scan scenario, both owned windows on a phone-width Playwright MCP check, and zero submissions. [Reproduction and screenshots](assignment-source.md#show-confirmed-closure-during-a-slow-refresh).
- [ ] Verify the exact hosted revision and complete the remaining QA24 criteria.

### December 4 local transcription suggestions for image-only instructions (QA24)

- [x] Reproduce the missing recognition action in the parent browser bundle and the missing suggestion in the parent response.
- [x] Recognise English text locally for one explicitly selected exact preview at a time. Keep manual review and correction authoritative.
- [x] Verify the actual Sources endpoint and CLI in both Lino encodings, the still-image worker on Bun and Deno, and reviewed drafts on Chromium, WebKit and phone-width Playwright MCP.
- [ ] Verify on the hosted revision and finish authenticated provider and native acceptance. [Evidence](assignment-image-feasibility.md#recognition-in-forms-and-cli).

### Résumé language in latest and suggested discovery (HH02, HH08)

- [x] Reproduce the ignored résumé language using the exact parent and a browser slot with newer English and older Russian résumés.
- [x] Reuse the shared résumé chooser in CLI, both Lino encodings and CV Sync. Freeze the choice in discovery and preserve saved receipt replay.
- [x] Record focused cross-runtime verification and the native browser before and after results. [Reproduction and evidence](latest-resume-discovery.md#honor-the-résumé-language-in-suggested-discovery).
- [ ] Verify exact hosted workflows and authenticated HeadHunter parity.

### Refresh confirmation when suggested search settings change (HH02, HH08)

The hosted Chromium failure showed a checked box after the selected résumé
language changed. The confirmation now follows the rendered search settings.
See the [failure and focused browser verification](latest-resume-discovery.md#reset-the-batch-confirmation-with-the-search-settings).

### Record why the HeadHunter sign-in window ended (HH01)

The manual login owner now distinguishes a renderer crash and loss of its browser
connection from an ordinary page close. The focused tests and headed Chrome
fixture exercise the event ordering and cleanup. See the [verification](jobs-manual-login.md#identify-why-the-sign-in-window-ended).

### Trace WebKit vacancy entry and pacing review (HH02, HH08)

The exact hosted failures and the local backoff reproduction are preserved.
The original assertions still run with bounded, opt-in diagnostics for the
next hosted occurrence. See [the investigation](ci-webkit-application-vacancy.md).

### Release a browser that fails during setup (HH01)

- [x] Reproduce the live-window leak on the parent with owned headed Chrome.
- [x] Release newly launched and reused sessions according to ownership when setup fails.
- [x] Verify cancellation and cleanup on Node, Deno and Bun and repeat the native reproduction. [Evidence](jobs-browser-profile.md#release-a-browser-that-fails-during-setup)
- [ ] Verify the exact hosted revision and complete authenticated HeadHunter acceptance.

### Preserve login termination during startup (HH01)

- [x] Reproduce the false open receipt with Chrome and measure the four state and acknowledgement failures on the exact parent.
- [x] Observe browser termination before navigation, retain opening status during pending writes, and reject unsuccessful navigation.
- [x] Verify the focused suite on Node, Deno and Bun and the fixed headed Chrome path. [Evidence](jobs-manual-login.md#preserve-browser-termination-during-sign-in-startup)
- [ ] Verify on the exact hosted revision and complete authenticated HeadHunter acceptance.

### Stop application browser setup (HH01, HH06)

- [x] Reproduce the missing setup signal and invalid interrupted receipt.
- [x] Forward cancellation and keep workspace ownership through acknowledgement.
- [x] Verify both receipt recovery and zero provider actions on Node, Deno and Bun. [Evidence](jobs-browser-profile.md#cancel-application-browser-setup-from-stop)

### Wait for the application receipt after a résumé Save (HH20)

- [x] Reproduce the hosted assertion by holding the application status request across reload.
- [x] Verify the saved editor before releasing status, then await the enabled Close control. [Evidence](ci-application-editor-recovery.md)
- [ ] Confirm the correction in the hosted Chromium job.

### Stop pending sign-in and vacancy navigation (HH01, HH06)

- [x] Reproduce the missing cancellation signal on the parent in both owners and with an owned headed browser.
- [x] Forward cancellation to document readiness and keep the workspace reserved through cleanup.
- [x] Verify the inactive receipts and zero provider submissions. [Evidence](jobs-manual-login.md#stop-while-a-sign-in-or-vacancy-document-loads)

### Recognize Arabic question punctuation in saved templates (QA04)

- [x] Reproduce the inherited approval on the parent in the CLI, both Lino encodings and Chromium.
- [x] Bind explicit Arabic question marks to the saved clause. Verify one-question templates and ordinary acknowledgments still qualify.
- [x] Verify 71 focused checks per runtime, zero provider drafts and the phone-width review. [Evidence](question-template-requests.md#arabic-question-punctuation-marks-an-added-clause)
- [ ] Confirm exact hosted and authenticated provider verification.

### Trace the deferred-question Save timeout in WebKit (HH05)

- [x] Preserve the exact macOS runner failure and compare the isolated Linux WebKit result.
- [x] Add bounded input diagnostics before and after the fill and at failure. [Investigation](deferred-questions.md#trace-the-webkit-save-control-after-question-entry)
- [ ] Observe the next macOS failure or successful run and resolve the remaining HH05 acceptance checks.

### Preserve verified résumé choice proof during polling (HH06, HH08)

- [x] Reproduce the WebKit proof timeout and trace the successful mutation and background read of the same revision.
- [x] Match the acknowledged application and observed choice before retaining proof in the client.
- [x] Verify that the proof survives polling and that a newer revision clears it. [Evidence](application-browser-budgets.md#keep-the-résumé-proof-visible-during-status-polling)
- [x] Confirm the résumé and editor recovery on [hosted WebKit shard 4](https://github.com/link-foundation/meta-sovereign/actions/runs/47387164935/job/145234149627).
- [ ] Complete authenticated HeadHunter verification.

### Distinguish shared browser termination events (HH01)

- [x] Reproduce the missing controller events on the published parent and record the actual order for owned Close, a native crash, page closure and connection loss.
- [x] Bind optional bounded lifecycle events to the shared controller and verify listener release, accurate owner receipts and zero fixture submissions. [Reproduction and logs](browser-session-lifecycle.md).
- [ ] Complete retained-tab workflow integration, full trace coverage, native notifications and authenticated HH01 verification.

### Keep the plan within the documentation size limit

GitHub Actions reported that the issue plan had 2,529 lines at `43cf4e49`.
The documentation job applies a 2,500-line limit. The December checklist
now has its own file, linked from the [main plan](PLAN.md). The repository
checks still enforce the same limit and verify the required documents.

- [x] Reproduce the reported line count and run both documentation checks.
- [x] Verify those checks on [hosted revision `6e5c24b0`](https://github.com/link-foundation/meta-sovereign/actions/runs/47392656766/job/145253208966).

### Review WhatsApp menu selections as interactions (QA04 and QA06)

- [x] Reproduce the blank list title and the approved reply inherited by a menu label.
- [x] Preserve the displayed choice and verify zero drafts across the CLI, both Lino encodings, browser preview and final delivery check. Verify the archive learns no rule from the selection. [Evidence](question-whatsapp-links.md#keep-menu-selections-out-of-question-automation)
- [ ] Verify on the exact hosted revision and complete authenticated WhatsApp and other provider cases.

### Save owner-edited questionnaire answers during review (HH06)

- [x] Reproduce the missing proposal on the published parent while the native questionnaire remains open.
- [x] Verify settled text edits on full forms and popups and native choices on the full form. Verify repeat deduplication, verification holds, remounts, prefill, test mode and zero submissions in Chromium and WebKit. [Evidence](application-owner-answers.md)
- [ ] Verify the mandatory browser check on GitHub Actions and complete authenticated manual review behavior.

### Preserve the default timeout for persistent CV browsers (HH01, HH14, HH21)

- [x] Reproduce SDK validation failing before Chromium opens when a CV caller omits the idle timeout.
- [x] Verify default and explicit timeout propagation, exact native tab reattachment and confirmed process exit. [Evidence](browser-closure.md#inherit-the-browsers-default-idle-timeout)
- [ ] Complete hosted, Jobs retention and authenticated provider verification.

### Report actual visibility when a workflow reattaches (HH01, HH14, HH21)

- [x] Reproduce both wrong visibility receipts against native Chromium.
- [x] Verify that the effective mode and the new request are both present, with the same retained tab and its existing contents. [Evidence](browser-closure.md#report-the-retained-browsers-actual-visibility)
- [ ] Confirm the mandatory hosted regression and finish the authenticated workflow criteria.

### Diagnose the second paced application open (HH06)

- [x] Preserve the exact published Chromium failure and run the isolated pacing scenarios.
- [x] Verify bounded request, navigation and service failure diagnostics. [Evidence](application-pacing-guard.md#trace-the-second-application-open-after-pacing-expires)
- [ ] Observe the next hosted attempt and establish the cause of the interrupted open.

### Separate mandatory daily-limit and verification checks (HH06, HH08)

- [x] Preserve the WebKit process timeout and identify which native cases completed before it.
- [x] Give daily-limit persistence and challenge recovery separate mandatory processes within the existing deadline. [Evidence](application-limit-challenge.md#separate-the-hosted-limit-and-challenge-checks)
- [ ] Verify both processes on the exact hosted revision.

### Retain the HeadHunter search browser on request (HH01)

- [x] Reproduce the missing retained receipt at the parent revision.
- [x] Verify typed CLI and Lino requests, the CV settings, guarded tab reuse and watchdog expiry. [Evidence](search-browser-retention.md)
- [x] Keep the opted-in browser across finite discovery and recover the same receipt without reopening it. [Evidence](search-browser-retention.md#retain-one-browser-across-discovery-reads)
- [x] Verify reuse across live collection and forced refresh, and report when collection came from the cache. [Evidence](search-browser-retention.md#reuse-the-browser-for-explicit-vacancy-collection)
- [x] Reserve the named profile after an unconfirmed sign-in or application closure until the same owner retries successfully. [Evidence](jobs-manual-login.md#keep-the-profile-reserved-until-browser-closure-is-confirmed)
- [x] Refuse manual sign-in when the slot already has a headless browser and leave the existing search intact. [Evidence](jobs-manual-login.md#refuse-sign-in-in-an-existing-headless-browser)
- [x] Bind delayed Close to the original sign-in across both Lino encodings, preserving the replacement window and draft. [Evidence](jobs-manual-login.md#bind-delayed-close-to-its-original-sign-in)
- [x] Verify explicit handoff from held visible sign-in to a subsequent read in the same process and tab. [Evidence](jobs-manual-login.md#keep-the-visible-browser-after-manual-sign-in)
- [x] Preserve a retained browser's configured idle interval when sign-in attaches. [Evidence](jobs-manual-login.md#preserve-the-retained-browsers-idle-setting)
- [ ] Integrate the remaining HeadHunter workflows and verify with an authenticated account.

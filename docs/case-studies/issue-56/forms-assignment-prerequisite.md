# Assignment repository prerequisite

[PR 57](https://github.com/link-foundation/meta-sovereign/pull/57) now holds a recognized test-assignment form before proposing or applying ordinary answers or attaching a PDF. An explicit GitHub existence check can associate an existing repository with that form and assignment revision. This implements the prerequisite mechanism for B17/B18; automatic repository/issue creation, English restatement, template selection, vacancy association and written deliverables remain required.

Visible task markers and result-link labels are recognized in English, Russian, Hindi and Chinese. Only bounded inspection text is used; linked documents are not fetched. The private version-1 `form-assignment:` namespace stores the canonical form URL, description fingerprint, optimistic revision and verified repository metadata. URL fragments do not create separate assignments. Later pages without the original task retain the hold. A changed recognized description clears the repository and changes the revision. This is a new namespace; existing records and their schemas are unchanged.

The hold precedes deterministic/profile/model proposals and automatic field/PDF actions. Reviewed PDF attachment checks it independently. Frozen review guards read current metadata without overwriting it with an older task description. Reverification invalidates all reviewed fields, including pages with no result-link field. Take-home exercise links are excluded from reusable answer learning.

`forms-assignment-link --file=inspection.json --repository=https://github.com/owner/repository --revision=…` verifies a repository after `forms-plan` has recorded the task and returned its revision. The bounded CLI inspection loader is shared with ordinary planning. The service issues one argument-vector `gh api --method GET repos/owner/repository` read, with a bounded response and deadline. A positive numeric repository ID, matching identity and canonical GitHub URL are required. No repository is created or modified by this check. Missing/malformed receipts, cross-form associations, changed revisions and cancellation cannot confirm the link. Process errors do not expose credential output. Shutdown aborts and drains the owned verifier before store cleanup.

The trusted POST `/api/forms/assignment/repository` uses both existing Lino transports. The browser requires a matching positive association receipt and has no local fake-verification fallback. Shared four-language controls preserve the owner's URL on failure and discard the old UI plan after verification. A new plan proposes the verified URL only for an assignment-result field, with assignment provenance and revision. Existing owner content remains protected. Existence is a point-in-time check, not confirmation that the task is implemented or correct.

## Reproduction and verification

On parent `50ddab328ff15b8185ce993681d1bf5905c4aaa4`, a form with a visible test assignment still offers ordinary saved/profile answers, automatic filling can write fields and attach the configured PDF, and reviewed attachment can upload a selected PDF. [forms-assignment-before.py](../../../experiments/issue-56/forms-assignment-before.py) temporarily loads that pinned parent, reproduces three failures and the production UI problem, and restores every working source in `finally`.

```sh
NODE_OPTIONS=--max-old-space-size=384 node --test --test-concurrency=1 js/tests/forms-assignment.test.js js/tests/forms-review-upload.test.js js/tests/forms-auto-prefill.test.js js/tests/forms-review-prefill.test.js js/tests/i18n.test.js js/tests/ci-contracts.test.js
deno test --v8-flags=--max-old-space-size=384 --allow-all --no-check js/tests/forms-assignment.test.js js/tests/forms-review-upload.test.js js/tests/forms-auto-prefill.test.js js/tests/forms-review-prefill.test.js js/tests/i18n.test.js js/tests/ci-contracts.test.js
RUN_BROWSER_E2E=1 FORMS_GROUP=forms-assignment FORMS_ASSIGNMENT_SCREENSHOTS=1 E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome NODE_OPTIONS=--max-old-space-size=384 node js/tests/e2e-forms-reader-browser.mjs
```

Ninety-five focused checks pass in Node and Deno. They cover whole-form/model exclusion, real configured/selected PDF refusal, positive readback, cross-form isolation, later pages, malformed storage, task changes during verification, frozen revisions, cancellation, CLI lifecycle, origin rejection, both Lino formats, no offline acknowledgement and four-language rendering. Existing upload, automatic/reviewed filling and locale checks remain passing.

Production Chromium verifies zero held proposals and no automatic writes, preserves a failed repository URL, confirms verification, then applies and reads back exactly the selected English-level and task-link fields. The owner name stays unchanged; the unrelated GitHub field stays empty. The owned review closes with no PDF or submission. The scenario has a separate mandatory browser group in both hosted lanes with the existing process deadline, rather than extending the larger Forms group. CI contracts verify its dispatch and mandatory status.

Independent Playwright MCP repeats the real production controls at desktop and 390-pixel phone widths. Its result contains the two actual field receipts. The fixture server independently records the owner name, `B2`, the expected repository, an empty unrelated GitHub field, zero files, zero submissions and a closed browser. GitHub responses are injected synthetic fixtures; no live repository or account is changed.

![Before: ordinary proposals are offered before the assignment repository](../../screenshots/issue-56-forms-assignment-before.png)

![Held form on a phone](../../screenshots/issue-56-forms-assignment-mcp-held-mobile.png)

![Verified repository with reviewed changes](../../screenshots/issue-56-forms-assignment-mcp-verified-desktop.png)

The [evidence archive](data/forms-assignment-prerequisite.tar.gz) and [hash manifest](data/forms-assignment-prerequisite.tar.sha256.json) preserve source snapshots, the pinned parent, failing-before logs, focused tests, browser/MCP results, server observations and screenshot hashes. Recollect with [collect-forms-assignment.py](../../../experiments/issue-56/collect-forms-assignment.py). Local checks use limited concurrency; hosted CI retains the full runtime/browser matrices.

## Owner attention for a held assignment

Open the Forms review, read a form with a visible test assignment and plan against a saved profile. On parent `3dfcc593`, the plan holds the proposals and the shared attention panel stays empty. Both Lino variants of the regression fail at the missing notice.

The shared attention panel and the desktop owner now receive a notice bound to the exact held plan. A visible browser can be focused while that plan, document and assignment revision are still current. The notice clears after repository verification, review closure or expiry. The foreground Forms console also displays the notice in its review list.

The 61 focused checks on each of Node and Deno cover both Lino encodings, changed destinations, stale notices, verified repository cleanup and desktop notification actions. Chromium reproduces the missing notice on the previous bundle. Chromium and WebKit verify its appearance and removal in the production interface. Independent Playwright MCP repeats the flow at 390 pixels. Its fixture records zero field writes, uploads and submissions. The only console errors are two fixture favicon requests.

![Before the attention panel lists the held assignment](../../screenshots/issue-56-assignment-attention-before-mobile.png)

![The attention panel shows the held assignment on a phone](../../screenshots/issue-56-assignment-attention-after-mobile.png)

### Linux desktop notification actions

The focused Electron experiment uses production Forms review planning, the
desktop IPC bridge, a headed Chromium tab and an isolated Freedesktop
notification service. After enabling notices and closing the app renderer,
it creates two held assignment reviews. **Show browser** brings the exact
first review to the foreground. An attempt to focus it after closing the
review is refused. **Later** dismisses the second notification and defers
its reminder for 15 minutes while keeping the assignment held. Neither
action submits a form. Both notification bodies contain only the generic
assignment prompt, and the Freedesktop service confirms both dismissals.

Use Electron 45.6.1, a Chromium executable, Xvfb, libnotify and Python 3.12
with `dbus-next` 0.2.3. Launch with a private notification bus.

```sh
META_SOVEREIGN_TEST_CHROMIUM=/absolute/path/to/chromium \
  dbus-run-session -- python3.12 experiments/issue-56/desktop-owner-attention-bus.py \
  xvfb-run -a /absolute/path/to/electron experiments/issue-56/desktop-assignment-attention.mjs
```

The session bus delivered both actions on Electron 45.6.1 and Chromium
158.0.8127.88. The Linux runner has no system D-Bus socket. The notification
service uses the private session bus. [Linux native verification log](data/desktop-assignment-attention.tar.gz)
(SHA-256 `6f82a1feca5cdd4083102c981a95b3d0a5a741b841e407beb5a7cc1be85b4ef6`).
Authenticated provider/model execution, external document coverage, native
Windows and macOS notification verification and other unchecked issue-wide
criteria remain open in PR 57.

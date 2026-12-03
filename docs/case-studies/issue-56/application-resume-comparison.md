# HeadHunter vacancy comparison before application entry

The pinned [vacancy insight worker](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancy-insights.mjs#L38-L64) compares the full vacancy with the local export selected in the original search. Meta Sovereign could analyze a saved vacancy corpus through CV, but the application preview did not expose a comparison.

## Reproduction

Use a search URL containing the hash of an exported résumé. Open a vacancy that mentions a technology found in the export and one missing from it. The isolated fixture uses PostgreSQL and React Native. With revision `80a5d5b2`, the application preview has no comparison. The focused service regression fails with `undefined` where a `compared` receipt is expected.

The preview now uses the original search’s résumé hash and the current browser slot to resolve the private export. It checks the artifact’s bytes and metadata, then runs the existing technology matcher on the full vacancy before entry. The result names the search résumé and distinguishes technologies found in that export, missing requirements, missing preferred technologies and other missing mentions. A missing or unreadable exact export yields an unavailable comparison. The application preview stays available. A comparison describes the search résumé and carries no authority to choose a résumé, change its contents or submit an application.

Configure the comparison in the application panel or use `--compare-resume`, `--no-compare-resume`, `COMPARE_RESUME` or `compareResume` in Lino configuration. Discovery-backed batches already inherit the exact original search URL. Application and batch settings freeze at start. The application journal recovers a saved comparison read-only. With vacancy collection off, the comparison derived from the description stays in memory with the description.

```sh
node --test --test-concurrency=1 js/tests/application-resume-comparison.test.js
deno test -A --no-check js/tests/application-resume-comparison.test.js
node experiments/issue-56/application-resume-comparison-browser.mjs docs/screenshots/issue-56-application-resume-comparison
```

The focused check covers the matching export, tampered bytes, CLI opt-out, both Lino encodings and workspace recovery. The five related test files passed 41 checks each in Node and Deno. The Chromium scenario renders the published UI before the change and the corrected UI at phone width, reloads the result in all four locales and verifies zero native application entries or submissions. The screenshots use the same synthetic vacancy and export. An independent Playwright MCP run at 390 pixels recovered the same four technology labels after reload, reported no page exceptions or horizontal overflow, and closed the fixture with zero native clicks.

## Alternate spellings from the vacancy

Open the same fixture vacancy after adding `Postgres` to its description. Its export contains `PostgreSQL`. The previous application review had no spelling suggestion. The first run of the focused regression produced five failures, including through both Lino encodings and the foreground CLI. The review now proposes `PostgreSQL (Postgres)` and ties it to the original search hash, verified export digest and current technology catalog. Technologies absent from the export, ambiguous names, known typos and spellings already present are excluded.

Use the application panel or `--update-resume-aliases`, `--no-update-resume-aliases`, `UPDATE_RESUME_ALIASES` or `updateResumeAliases` in `.lenv`. The setting defaults on and the master `vacancyInsights` option disables it. It can run with comparison disabled. The receipt is read-only and stays in memory with the vacancy when collection is disabled. Local suggestions do not prepare a native CV editor or confirm a provider Save.

Forty-six focused tests passed on each of Node and Deno. Run `node experiments/issue-56/application-resume-aliases-browser.mjs docs/screenshots/issue-56-application-resume-aliases` with `RUN_BROWSER_E2E=1` for the preceding and changed phone views. Chromium checked all four locales and zero native application actions. Playwright MCP at 390 px separately confirmed the suggestion before and after reload, comparison disabled, all owned pages closed and zero clicks. Chromium's MCP instance logged one `ERR_CACHE_WRITE_FAILURE` for the bundle during this run. The review reloaded and no page exceptions or overflow were observed.

[Before spelling suggestions](../../screenshots/issue-56-application-resume-aliases/resume-aliases-before.png) · [Suggested spelling for the selected CV](../../screenshots/issue-56-application-resume-aliases/resume-comparison-after.png)

The separate application-driven native CV update workflow and authenticated provider verification remain required for HH03.

## Prepare a reviewed About spelling change

Open the isolated vacancy with spelling suggestions and select **Review About draft**. Revision `80cf520f` showed the suggestion but offered no draft review. The new action derives the original and proposed text from the acknowledged application request, exact private export and current catalog. It adds the evidenced alternate spelling alongside an existing technology in About, preserving the surrounding prose. Read-only comparisons and test-mode applications remain available without admission to the native editor.

Review both texts, close the application review to release its workspace, then select **Prepare About in HeadHunter**. The server rechecks the application request, catalog, export digest, proposal fingerprint and any newer verified CV Save before opening the native editor. The owner can edit or cancel the draft. A verified receipt requires the owner’s native Save and a fresh export containing the final text. The CV panel recovers that receipt on reload. Selecting the vacancy again also recovers the matching receipt in the application panel.

```sh
node --test --test-concurrency=1 js/tests/application-resume-comparison.test.js
node experiments/issue-56/application-alias-review-browser.mjs docs/screenshots/issue-56-application-alias-review
```

The foreground CLI exposes `vacancies-application-alias-review` for the exact vacancy URL and application request ID. Pass the resulting fingerprint and change ID to `vacancies-cv-prepare` with `--review-kind=application-alias`, `--application-url`, `--application-request-id` and `--observe-save=true`. The two Lino encodings use the same source and preparation guard.

Fifty-one focused tests passed on each of Node and Deno. Chromium verified that the application opened and submitted zero forms, a trusted Save preserved the owner’s final About edits in the fresh export, and the matching receipt survived reload. At 390 px, an independent Playwright MCP run confirmed one native Save, one fresh read, four application fixture sessions closed and zero application clicks, with no overflow or page exceptions. Its console recorded a missing fixture favicon and one bundle cache-write error. The page reloaded and recovered the receipt. Both runs used synthetic provider pages.

[Previous spelling suggestion](../../screenshots/issue-56-application-alias-review/application-about-before.png) · [About preview](../../screenshots/issue-56-application-alias-review/application-about-review.png) · [Confirmed Save](../../screenshots/issue-56-application-alias-review/application-about-saved.png)

## Prepare in an existing separate browser

Open the relevant CV in an existing HeadHunter browser slot. In **Review About draft**, enter that slot under **Separate CV editor browser slot** or pass `--editor-browser-slot=<slot>` in the foreground CLI. Prepare the draft while the original application review is still open. The guard checks the exact application request and original profile, resolves the editor profile separately, and refuses a slot alias that resolves to the same directory. The dedicated editor lease permits actions on the exact single application during observation and prevents another vacancy operation from acquiring either browser through the workspace. Closing the application leaves the editor lease active until the owner Saves, cancels, or stops observation. Verified snapshots and recoverable receipts remain associated with the original application slot.

The published `cc84f0fa` panel required the application to close before editing. The Chromium comparison checks the disabled action in that panel and opens the separate fixture editor in the new panel. It verifies one owner Save, retention of the owner's edited text in the fresh export, and zero application entries or submissions. At 390 px, Playwright MCP also checked the empty and same-slot refusal, the active application during the Save observation, the named receipt after reload, zero application clicks and zero page exceptions. All fixture application pages closed. Both Lino encodings cover the same checks for the exact owner, cancellation, attempts to start competing work and the source-slot receipt. Browser identity uses synthetic provider pages and a separate fixture context.

```sh
node experiments/issue-56/application-alias-review-browser.mjs docs/screenshots/issue-56-application-alias-editor --separate-editor
```

[Previous application-only review](../../screenshots/issue-56-application-alias-editor/application-about-before.png) · [Separate slot selected](../../screenshots/issue-56-application-alias-editor/application-about-review.png) · [Waiting for native Save](../../screenshots/issue-56-application-alias-editor/application-about-awaiting.png) · [Recovered Save](../../screenshots/issue-56-application-alias-editor/application-about-saved.png)

## Open a dedicated editor from the application review

Select **Open a separate CV editor** after reviewing the About text. The foreground equivalent is `vacancies-cv-prepare` with `--open-editor=true`. The workspace owns a dedicated `cv-aliases` profile under the CV browser policy. The browser checks that the exact target CV is authenticated and idle. On a new profile it can reuse the HeadHunter session from the application slot, or wait for the owner to sign in in the separate window. Both Lino encodings expose that wait and its cancellation. The service revalidates the original review after sign-in and keeps the existing native Save and fresh export checks. The application tab remains independently owned.

The previous `a74b5da6` panel required an already open editor slot. Chromium opened the managed editor from a blank fixture tab, observed one native Save, retained the owner's final edits and recovered the receipt after reload. The application recorded zero entries and submissions. An independent Playwright MCP run at 390 px observed one Save and one fresh export, and recovered the named receipt with the application still open during editing. It reported no page exceptions or horizontal overflow. The fixture logged one missing favicon and closed all resources. A focused browser-profile test verifies that session reuse copies only HeadHunter-domain cookies into the empty editor profile. Orchestration across the bilingual review and authenticated provider verification remain required for HH03 and HH19.

```sh
node experiments/issue-56/application-alias-review-browser.mjs docs/screenshots/issue-56-application-alias-managed --managed-editor
```

[Previous separate-slot control](../../screenshots/issue-56-application-alias-managed/application-about-before.png) · [Open a dedicated editor](../../screenshots/issue-56-application-alias-managed/application-about-review.png) · [Waiting for the owner's Save](../../screenshots/issue-56-application-alias-managed/application-about-awaiting.png) · [Recovered managed Save](../../screenshots/issue-56-application-alias-managed/application-about-saved.png)

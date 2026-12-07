# Browser fixture and capability assertions

## Open saved answers and interrupted CV reviews after reload

On `42631605`, [WebKit shard 4, lines 2099–2116](https://github.com/link-foundation/meta-sovereign/actions/runs/47796250299/job/146558864297#step:14:2099) saved the answer and then timed out selecting the rule after reload. The job screenshot shows a collapsed Questions and saved answers panel. [WebKit shard 7, lines 2407–2435](https://github.com/link-foundation/meta-sovereign/actions/runs/47796250299/job/146558864210#step:14:2407) timed out opening the nested comparison panel while restoring a review. [Pipeline status, lines 377–379](https://github.com/link-foundation/meta-sovereign/actions/runs/47796250299/job/146588754274#step:5:377) propagated the browser failures.

Both fixtures now use the same keyboard opener as Follow. It waits for the summary, checks whether the panel is already open and verifies native focus and the resulting open state. The saved-answer test still checks the exact answer and equivalent question through the UI. The CV test opens both panels again after restoration and still checks a single acquisition read, zero provider actions before explicit resume and the original review identity.

The focused probe moves the first summary 80 px after selecting pointer coordinates on reload. `DISCLOSURE_RELOAD_PARENT=1` loads the two exact fixture helpers from `42631605`. Each parent click reaches the surrounding `DETAILS` element and reproduces the hosted timeout at the same control. Removing the variable runs the corrected fixtures, which both pass through the same layout movement. The hosted logs establish the hidden panels, and the original dispatch sequence remains undetermined. Both full browser groups also passed without the forced movement in local Ubuntu 26.04 WebKit.

```sh
export RUN_BROWSER_E2E=1 E2E_BROWSER=webkit E2E_REDUCED_EFFECTS=1
export DISCLOSURE_RELOAD_SHIFT=1
export NODE_OPTIONS='--import=./js/tests/helpers/e2e-reduced-effects.mjs --import=./experiments/issue-56/trace-disclosure-reload.mjs'
QUESTIONS_REFUSAL_ONLY=1 node js/tests/e2e-questions-browser.mjs
EXPERIENCE_REVIEW_OWNED_ONLY=1 node --input-type=module <<'JS'
import { runBrowserScenarios } from './js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvExperienceReview } from './js/tests/helpers/e2e-cv-experience-review.mjs';
await runBrowserScenarios('cv-experience-preparation', [verifyCvExperienceReview]);
JS
```

The archive preserves the three complete failed-job logs, the two hosted fixture summaries, the closed-panel screenshot, the local replays and the exact fixture sources. [Evidence archive](data/webkit-reload-disclosures.tar.gz) · [File hashes](data/webkit-reload-disclosures.tar.sha256.json)

## Popup submission and assignment browser registration

The `1350f87f` popup scenario confirmed delivery, then found its former page
counter missing after navigation. This reproduced in Chromium, WebKit and the
local Chromium fixture. The assertion now reads the same-origin synthetic
submission receipt and checks the exact owner-edited letter and a single
submission. Local Chromium passed the full popup recovery and closed all owned
browsers. Local Linux WebKit timed out earlier while collecting the first
fixture vacancy. Hosted WebKit previously reached the receipt assertion.
[Chromium, lines 1271–1302](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578759898)
[WebKit, lines 1018–1044](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578759349)

On `aa6df6d9`, the distinct linked-source graph case brought the browser
registry to 169 checks across eight shards. The largest shard now has 22 checks.
The contract verifies exact coverage and uniqueness for both mandatory engines
with the same eight shards, 35-minute jobs and 180-second case timeout. The
LinkedIn screenshot driver also now qualifies two browser globals for lint.
Fourteen focused workflow checks and scoped ESLint passed.
[Workflow contract, lines 655–669](https://github.com/link-foundation/meta-sovereign/actions/runs/47201368703/job/144594170069)
[ESLint, lines 552–554](https://github.com/link-foundation/meta-sovereign/actions/runs/47201368703/job/144594170815)
[Evidence](data/ci-fixtures-aa6df6d9.tar.gz)
[File hashes](data/ci-fixtures-aa6df6d9.tar.sha256.json)

## Successor documentation format failure

The [Lint and Format Check job](https://github.com/link-foundation/meta-sovereign/actions/runs/47193571881/job/144565947565) for `ad4ec2969cd63be1f8bf42db05cb564ad25c7674` reported zero ESLint errors. Lines 945–948 identify two files rejected by Prettier, `ci-hosted-fixtures.md` and `desktop-configuration.md`. The formatting correction changes only the affected Markdown layout. Scoped Prettier passed on both documents. Repository links, GitHub Pages and the scheduled security audit had passed on that SHA at 20:25 UTC. The main runtime and browser checks still require a hosted run through the formatting gate. [Hosted log](data/ci-ad4ec296-format.log.gz)

## December 3 exact-head check failures

The December 3 snapshot at 20:09 UTC recorded 20 failures in the [Checks and release run](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666) for `d2a3011cc89e40c281f0bc06a198a5b131fcfd7b`. The separate [Desktop](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099591), [Pages](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099594), [Security](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099615) and [repository links](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099774) workflows passed on that SHA. [Windows Deno shard 2](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539376827) passed with the earlier runner-path corrections.

| Hosted failure                                                                                                                                                                                                                                                                                                                                                                        | Cause and regression                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ubuntu Node, lines 9902–9958](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539376986) and [Chromium shard 5, lines 1097–1123](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374494)                                                                                                                      | The browser's isolated reply action omitted a page helper. The unit test reproduced the exception, and Chromium reproduced a confirmed send with `document-changed` during reveal. The browser now verifies the exact reply and preserves the confirmation when reveal cannot proceed.                                                                                                                                                    |
| [macOS Node shard 3, lines 10323–10360](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539377029) and [macOS Deno shard 3, lines 3844–3870](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539378260)                                                                                                           | The CV fixture supplied an empty About section without declaring it observed. The updated case first checks the refusal and then verifies an explicitly observed empty section without opening a workplace editor.                                                                                                                                                                                                                        |
| [Windows Node shards 2 and 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539377050)                                                                                                                                                                                                                                                            | Archive option validation imported the storage codec. The CV platform catalogue also imported vacancy routes through the experience route. The cold startup and authenticated route tests now distinguish those consumers and verify that the routes still open at their normal entry points.                                                                                                                                             |
| [Chromium shard 2, lines 1806–1861](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374450) and [WebKit shard 2, lines 1549–1604](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539376334)                                                                                                                   | The fixture tried to start another job from the old CV review after a native Save. The browser group verifies the required refresh and separately covers never-received and canceled requests, with no replay after reload.                                                                                                                                                                                                               |
| [Chromium shard 3, lines 1156–1183](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374243)                                                                                                                                                                                                                                                      | A new block-delimited LinkedIn description moved the fixture's text substitution onto a neighboring role. The synthetic export now renders the posted values for the exact saved role. The regression still refuses a stale fresh read and distinguishes a closed editor from Save.                                                                                                                                                       |
| [Chromium shard 1, lines 1231–1346](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374029), [shard 4, lines 1386–1409](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539375231) and [shard 5, lines 1293–1351](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374494) | The HeadHunter fixture inspected page globals after a normal post-Save navigation, expected an earlier technology comparison, and treated a write-lock refusal as an issued application. The assertions now read the exact receipt and text across pages, verify the expected alternate spellings, and retry only a definite lock refusal for the same reviewed application.                                                              |
| [Chromium shard 7, lines 1282–1314](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374028) and [WebKit shard 7, lines 983–1069](https://github.com/link-foundation/meta-sovereign/actions/runs/47184099666/job/144539374443)                                                                                                                    | A Forms seed reused a stale revision. Additional reruns found that a synthetic publication lookup crossed repository boundaries and a chat-case assertion assumed a cold cache. The fixtures now verify the exact revision and repository, expected vacancy reads with and without a cached result, and zero submissions. The notice-pattern test enters a fresh document after the prior scenario changes viewport and disclosure state. |

The focused Chromium confirmations rerun passed the original scenario and exposed the same navigation problem in the separate cover-letter scenario at `e2e-application-letter-attachment.mjs:107`. The fixture now records the posted letter and its independent effect counters in the synthetic browser session. The three attachment scenarios pass, including the batch case with zero applications sent and the search-card case with one separately confirmed cover letter. The full Forms assignment group and CV preparation group passed on Chromium. WebKit passed the two consecutive notice-learning scenarios. The production web build also passed.

[Archived log excerpts and local reproductions](data/ci-fixtures-d2a3011c.tar.gz) · [File hashes](data/ci-fixtures-d2a3011c.tar.sha256.json)

## Desktop archive selection and repeated send receipts on `1350f87f`

The [December 3 hosted run](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046) started at 20:28:39 UTC for `1350f87f4cfdd3b30aac0e2bc50ad460e166c6b6`. These failures reproduced in the owned desktop, send and provider-preview fixtures.

| Hosted evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Cause and correction                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Ubuntu Node, lines 9909–9930](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761103), [Ubuntu Bun, lines 13437–13455](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761461), [Ubuntu Deno, lines 5188–5216](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761801), [Windows Node, lines 19831–19851](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761872), [Windows Bun, lines 15129–15152](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761197) and [Windows Deno, lines 22104–22131](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761409) | The desktop assertion lacked the interface defaults and nullable archive field added for rolling `serve`. Testing the actual values found Electron skipped the archive resolver, so an explicit archive was discarded. Electron now uses the same CLI, environment and `.lenv` precedence as `serve`. The shell fixture verifies the selected path reaches the server.                                                                                                       |
| [Windows Node shard 3, lines 21822–21871](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761368)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | A later confirmed send loaded the saved message with a vector clock. The initial result had the same provider receipt without storage metadata. The send response now uses the same fields for the initial send, concurrent callers and receipt replay. The storage copy retains its clock. A later repeat deterministically reproduces the mismatch on the parent. The restart tests compare complete Telegram and VK responses in addition to the count of provider calls. |
| [Chromium shard 8, lines 1138–1162](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578758662)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | The LinkedIn attachment reached question review, where the destination could exceed the available width. A longer query reproduces this deterministically with published-parent styling. Shared evidence now wraps the literal destination. Chromium, WebKit and phone Playwright MCP verify the exact URL and review requirement with zero sends.                                                                                                                           |

The desktop and send regressions pass 33 focused cases in each of Node, Deno and Bun. The browser regressions use a synthetic archive and mock messenger transport. [LinkedIn comparison](question-linkedin-links.md#long-destinations-at-phone-width) [Evidence archive](data/ci-fixtures-1350f87f.tar.gz) · [File hashes](data/ci-fixtures-1350f87f.tar.sha256.json)

## WebKit discovery and manual-login slot selection

Two scenarios failed in the [macOS WebKit shard 4 on `1350f87f`](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578758583). At lines 1135–1138, WebKit rejected discovery probes to other loopback endpoints before Playwright request interception could isolate them. The browser-preferences fixture now supplies unavailable responses to those probes in the test page and waits for the real, successful discovery response from its own server. The test still checks the binary Lino request, response and saved value after reload.

At lines 1187–1214, the manual-login fixture opened the default `jobs` slot while it was selecting `manual-account`. The scenario now waits for the initial status and the successful status request for `manual-account` before opening the browser. It then asserts that the native opener received that slot and that Settings and Operator can focus the exact window without private reads, writes or submits.

The discovery failure also reproduced on Linux WebKit with request interception alone. The earlier manual-login case passed there, so the slot mismatch is evidenced by the hosted run. Both corrected scenarios pass in Linux Chromium and WebKit. [Evidence archive](data/ci-webkit-navigation-1350f87f.tar.gz) · [File hashes](data/ci-webkit-navigation-1350f87f.tar.sha256.json)

## Windows priority and rolling configuration regressions on `72fece5e`

The [Windows Node shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47202856498/job/144602369873) failed at lines 19829–19836 because a preexisting test still expected stored numeric strings and mixed numeric lists to be rejected. These are valid legacy forms under `be8c8c21`. All persisted policy readers now have regression assertions for their exact IDs and unchanged stored records. Strict writes still reject the legacy forms. Persisted wrong-kind, unresolved and malformed priorities still fail. The five focused Node cases pass.

The [Windows Deno shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47202856498/job/144602369406) failed at lines 23084–23105 while waiting for the configured rolling host's named pipe. A separate rolling case had completed initial startup in 5563 ms on the same runner. The failed case emitted no child output, leaving the preceding cause unobserved. It now prints the failed phase, elapsed time and bounded child output on error, retaining the existing readiness budget. The focused Linux Deno case passed with initial readiness in 4651 ms. The Windows result remains open pending hosted evidence. [Evidence archive](data/ci-windows-configuration-72fece5e.tar.gz) · [File hashes](data/ci-windows-configuration-72fece5e.tar.sha256.json)

The [Windows Node second shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47202856498/job/144602369535) and [Ubuntu Deno third shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47202856498/job/144602369898) also identified two older assertions. At lines 23477–23480 on Windows and 4829–4838 on Ubuntu, the tests expected a persisted numeric priority string, a mixed list and a signed community ID to fail. The test now compares exact normalized IDs and verifies that the owner records survive unchanged. The strict write checks and refusals for wrong-kind, unresolved and invalid values remain. The local baseline reproduced both failures, and all 18 focused checks passed in each of Node, Deno and Bun. In the [earlier Windows Deno run](https://github.com/link-foundation/meta-sovereign/actions/runs/47196344046/job/144578761434), lines 21776–21778 show the successful configured rolling test. [Evidence archive](data/ci-vk-legacy-shards-72fece5e.tar.gz) · [File hashes](data/ci-vk-legacy-shards-72fece5e.tar.sha256.json)

## Remote runner fixture paths on Windows

The Windows Deno shard on `b3a1ffeb` rejected a native temporary path in the server runner profile. The profile correctly requires POSIX paths for the SSH host, so the API returned 503 and the preparation tests failed during profile validation. The fixture now supplies a POSIX destination and translates that exact destination to its owned temporary checkout only at the simulated transport. Graph verification still starts real Node. The native installation cases require POSIX ownership and permission checks and run on POSIX hosts. Windows still runs the graph, profile, API and Docker contract checks. The local verification passes 19 Node checks and 16 Deno checks with three substeps. [CI failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47180322290/job/144524203152) · [Evidence archive](data/ci-platform-fixtures-b3a1ffe.tar.gz) · [File hashes](data/ci-platform-fixtures-b3a1ffe.tar.sha256.json)

## HeadHunter vacancy identity and answer text

The Windows Deno shard on `b3a1ffeb` expected a short vacancy card to have no answer context. Since `cd0c7b25`, a verified numeric vacancy ID is kept as evidence for matching the assignment link. The older test expected the entire object to disappear. The regression reproduces locally on Node, and the updated expectation verifies that a short or oversized card retains only vacancy identity and supplies no description or pay. Missing IDs still carry no evidence. The vacancy and question-context checks pass 24 tests each in Node and Deno. [CI failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47180322290/job/144524203152)

## HeadHunter profile identity across temporary directory aliases

At `b3a1ffeb`, the Deno jobs on macOS and Windows both failed in the managed alias profile fixture. The opener resolves the physical workspace before selecting the source Jobs profile. The mock compared the physical path with the original spelling, threw before cookie collection, and the fixture later failed with an empty cookie handoff. A local temporary directory alias reproduces the same assertion. Comparing the physical profile and entering through a deliberate workspace alias preserves the exact cookie, navigation and cleanup assertions. Eleven focused checks each pass in Node and Deno. [macOS job](https://github.com/link-foundation/meta-sovereign/actions/runs/47180322290/job/144524203356) · [Windows job](https://github.com/link-foundation/meta-sovereign/actions/runs/47180322290/job/144524203152)

The [Checks and release run](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722) was created at 12:07:18 UTC on November 23, 2026, for `4d0a2f5dd6e7843a1959543ba50f7011b5c1c3a5`. Windows Node, Deno and Bun reported five distinct failed assertions across four files.

| Hosted evidence                                                                                                                                                                                                                                                    | Cause                                                                                                                                                                                             | Correction                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Node, log lines 16267–16321](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688535824) and [Bun, lines 5863–5913 and 23292–23344](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688536560) | Two tests still used an ordinary owner draft to exercise the generic automated-send refusal. Owner drafts now enter the confirmed native HH path, so each sentinel reported an unexpected launch. | Both tests mark the input as automated and retain the expected `answer-choice-required` and zero launches. The separate frozen-text and browser identity checks still run. |
| [Deno, lines 18824–18835](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688536123) and [Bun, lines 18179–18202](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688536560)                   | The VM lacked the browser `URL` constructor required to inspect assignment instructions.                                                                                                          | Provide the standard constructor in the test realm. Both clock drift and native document replacement assertions remain.                                                    |
| [Node, lines 16338–16378](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688535824) and [Bun, lines 50811–50867](https://github.com/link-foundation/meta-sovereign/actions/runs/45171286722/job/137688536560)                   | The unavailable-browser snapshot omitted the two independently available owner-attention capabilities.                                                                                            | Assert the full response, including the attention flags and the continued refusal of browser-dependent actions.                                                            |

The [source and log archive](data/ci-hosted-fixtures.tar.gz) contains a named excerpt for each hosted failure, focused results from all three runtimes and the four affected tests. Eighteen focused cases pass in each runtime. The product routes and CI requirements are unchanged. The Windows checks for the new commit require hosted runners.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/browser-text-admission.test.js js/tests/hh-web-ui.test.js js/tests/forms-document-identity.test.js js/tests/vacancy-search.test.js
deno test --v8-flags=--max-old-space-size=384 --no-check -A js/tests/browser-text-admission.test.js js/tests/hh-web-ui.test.js js/tests/forms-document-identity.test.js js/tests/vacancy-search.test.js
bun test --max-concurrency 1 js/tests/browser-text-admission.test.js js/tests/hh-web-ui.test.js js/tests/forms-document-identity.test.js js/tests/vacancy-search.test.js
```

## Use a native Windows icon during packaging

The Windows x64 desktop build on `fa3a36d1` reached Electron Builder's
icon conversion, then exited after GitHub returned 504 for `icons@1.2.3`.
The Windows arm64, macOS and both Linux jobs in that run passed. The log shows
the converter request, its retry stack and the failed build step. [Windows x64 build step](https://github.com/link-foundation/meta-sovereign/actions/runs/47422785978/job/145361677424#step:10:1).

The icon renderer now saves seven raster sizes from the existing SVG into a
native ICO. The Windows configuration selects that tracked file, so Electron
Builder can use it without downloading a PNG-to-ICO converter. The installed
Electron Builder resolver returns the checked-in ICO directly, and its Windows
resource editor accepts all seven sizes. The focused packaging regression fails
on the previous configuration and passes with the ICO. The full packaged
Windows launch still depends on the hosted smoke test.

```sh
node --test --test-concurrency=1 --test-name-pattern='native Windows icon' js/tests/mobile-electron-packaging.test.js
```

## Stage only the desktop attention fixture dependencies

The Windows Deno shard on `7b3f810b` reported one failure among 3,047 tests. The
desktop runtime packaging test exceeded its five-second deadline while staging
and importing the attention modules. The downloaded job log names the test at
line 15734, reports the timeout at lines 24908–24909 and gives the shard totals
at line 24921. [Windows Deno shard](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407532030).

The fixture now stages the complete locale tree and the source files reached by
the import, reducing the staged tracked files from 459 to 187. It retains the
deadline and verifies the same imports and translations. The isolated test
passed in local Node and Deno. On Linux, the Deno case took 483 ms after the
change and 826 ms before it. The hosted Windows result still needs verification.

## Keep the release workflow within the source line limit

The [line-limit job on `f920df8a`](https://github.com/link-foundation/meta-sovereign/actions/runs/47457415391/job/145476784778)
reported one 1,502-line file. Running the same command locally named
`.github/workflows/release.yml`. The automated release branch check now
lives in the existing changeset validator. The workflow is 1,491 lines.
The line-limit command passed all 6,801 files and the validator preserved
both the automated release skip and the one-changeset issue branch result.

## Keep vacancy filters editable during browser status reads

On `7b3f810b`, the vacancy blank-search scenario failed in WebKit. The input
trace at line 918 records WebKit focusing the Search words field and then
blurring it while the field was disabled, before any input event. The URL
assertion at lines 923–947 shows the lost query in both provider requests.
[WebKit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530279).

The CV workspace checked the selected browser slot after mount and disabled the
entire settings fieldset while that request was pending. The workspace now
allows edits during read-only status checks and keeps browser action buttons
disabled until the checks settle. Confirmed active operations still lock the
fields. The browser regression holds the login status response open, types
`Python`, then starts the search and confirms the field is locked while the
browser opens. The same query must reach both provider reads. The regression
fails against the previous bundle while the status response is held.

[Before and after captures](../../screenshots/issue-56-vacancy-pending-status)
show the settings during the same pending status read. The fixture used a local
server and made no live provider requests. The [verification archive](data/vacancy-pending-status.tar.gz)
contains the hosted failure, local WebKit reproduction, passing WebKit and
Chromium checks, and independent Playwright results.

The [security audit on `f920df8a`](https://github.com/link-foundation/meta-sovereign/actions/runs/47457415388)
flagged the recorded experiment's generated Playwright source at line 99
(`js/bad-code-sanitization`). The helper now exports a static verifier and
takes the loopback URL and paths as arguments. A focused Chromium run against
an isolated server reproduced both prior states using that export. The
parent field was disabled, the current field kept `Python` and keyboard
focus, and Search stayed disabled in both captures. There were no provider
clicks or browser errors. Hosted CodeQL verification is pending.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node js/tests/e2e-vacancy-blank-search-browser.mjs
```

## Verify the current manual sign-in notice

On `7b3f810b`, the manual HeadHunter sign-in group waited for obsolete banner
copy. The selector and timeout appear at lines 931–935 of the [WebKit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530044)
and lines 1195–1199 of the [Chromium job](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530432).
The focused WebKit run reproduced the same timeout locally.

Chromium and WebKit pass with the current notice in the exact account slot.
It also verifies that the notice appears from Settings and Operator, focuses
the correct window, and closes with zero reads, writes or submits against
the private sign-in form. The [verification archive](data/manual-login-attention.tar.gz)
records the hosted failures, the local reproduction, and both passing runs.
The fixture uses a local page. Live sign-in remains unverified under HH01.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node js/tests/e2e-jobs-manual-login-browser.mjs
```

## Trace the hosted editor and assignment timeouts

The [December 4 browser run](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507)
for `7b3f810b` had four timeouts waiting for `awaiting-save`.
These occurred in the [bilingual application editor, lines 1660–1671](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530070),
[standalone Chromium editor, lines 1909–1920](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530130),
[Chromium managed observation, lines 1215–1226](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530213),
and [WebKit managed observation, lines 955–966](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530353).
The existing logs show the missing receipt but leave the preparation request's
result unknown. The fixture now reports up to eight preparation and status
requests, status codes, recognized receipt states and aggregate browser
attachment and navigation counts on failure. An injected HTTP 409 in WebKit
confirmed the diagnostic retained the refusal code and excluded the fixture's
response details. The current isolated Chromium runs passed the managed
observation, standalone Save and refresh, and application résumé comparison
with tracing enabled. The registered bilingual WebKit case also passed with
one owner Save, two paired exports and zero application actions. A separate
fixture injected HTTP 409 and verified the trace emitted `jobs-cv-conflict`
without writing any response detail or attaching an editor.

The [WebKit assignment scan, lines 3147–3163](https://github.com/link-foundation/meta-sovereign/actions/runs/47431193507/job/145407530262)
timed out waiting for a draft response. The scan now identifies which of its
three draft attempts failed and, with input tracing enabled, whether the
request started and whether the control was disabled. The isolated registered
WebKit case passed with two expected refusals, one model call, closed sources
and zero submissions. The same hosted job recorded an application-open HTTP
400 and an `interrupted` receipt before the ready wait expired (lines 895–911).
The pacing check now reports the bounded server refusal code for that request.
The focused WebKit pacing cases confirmed one owner delivery, zero automatic
sends and browser cleanup.
These changes preserve the existing waits and delivery assertions. The hosted
causes remain unconfirmed.

[Hosted excerpts and local traces](data/hosted-fixture-traces.tar.gz)

## Linux WebKit phone layouts and owner-wheel interruption

The [December 6 check run](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482) used Ubuntu 26.04, Playwright 1.65.2 and WebKit 27.2 build 2388 on `4320d2d6`. All Linux runtime jobs and Chromium shards passed. Seven WebKit shards failed.

| WebKit job                                                                                              | Failure                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Shard 1](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071308)  | Vacancy metadata at line 2136 and the desktop download page at line 2296 exceeded the 390 px viewport.                                                                                  |
| [Shard 3](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071112)  | Application rejection exceeded the phone viewport at lines 2159–2182.                                                                                                                   |
| [Shard 4](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071211)  | Native letter attachment reached the phone assertion at line 2564.                                                                                                                      |
| [Shard 7](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071230)  | Supervised application reached the same assertion at line 2349.                                                                                                                         |
| [Shard 8](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071115)  | Desktop appearance measured 396 px of content in a 390 px viewport at line 3041. Vacancy suggestions failed the phone assertion at lines 3091–3114.                                     |
| [Shard 9](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224071199)  | Application salary review exceeded the viewport at line 2345. The chat scan sampled 207 px during an owner wheel gesture and measured 233 px after the scan stopped at lines 2083–2105. |
| [Shard 10](https://github.com/link-foundation/meta-sovereign/actions/runs/47692948482/job/146224070998) | Application limits and CV snapshot publication failed at lines 2181–2233.                                                                                                               |

Five affected app checks passed on local Ubuntu 24.04 with Playwright 1.65.2. The shared assertion records the layout and visual viewport widths, the bounding boxes and actions of elements beyond the viewport, and an overflow screenshot when diagnostics are enabled. Cases that measured immediately after resizing now check after the browser has processed the viewport change. Persistent overflow of any size still fails. The [bounded viewport probe](../../../experiments/issue-56/phone-viewport-frames.mjs) verifies that an 800 px element still fails a 390 px check and identifies the element in the trace.

A disposable Ubuntu 26.04 container with WebKit 27.2 build 2388 reproduced both the desktop appearance and download failures after adding `fonts-dejavu-core` and `fonts-ubuntu`. The container's default sans-serif selection changed from WenQuanYi Zen Hei to DejaVu Sans. In Russian, native file inputs reached 392 px, the Settings text-size reset reached 396 px, and the theme control reached 411 px with a pending event stream. The file fields now fit within their own panel. The scale controls wrap and the header gives the connection status and buttons room by shortening the visible title at narrow widths. The registered download check verifies file-field containment in four locales and the appearance check verifies that the slider and reset work at phone width.

In the [before-and-after fixture](../../../experiments/issue-56/phone-overflow-evidence.mjs), both pages measured 390 px of content after applying the CSS. The fixture supplied its own release response, local event-stream state and synthetic download filename. Each of the three CV publication cases also measured 392 px immediately after resize and 390 px after the rendering update, then passed its publication assertions with zero provider sessions. [Screenshots](../../screenshots/issue-56-webkit-phone) · [Local reproductions and passing runs](data/webkit-phone-font-fixtures.tar.gz)

The chat scan remains bound to a trusted Playwright wheel gesture. Its virtual-list fixture applies the wheel delta synchronously, records the observed new offset and verifies the scan reports owner activity without restoring the initial offset. The old 30 ms sample could capture an intermediate point in the browser's wheel animation. The full HeadHunter chat-list group passed in the Ubuntu 26.04 container, including the 12 scan cases.

The next hosted [WebKit shard 1](https://github.com/link-foundation/meta-sovereign/actions/runs/47698743972/job/146240618820) still failed the vacancy metadata case at lines 2139–2145. The initial assertion read 392 px, followed by a diagnostic read of 390 px with no elements outside the viewport. The same fixture reproduced both readings in the disposable Ubuntu 26.04 container. The vacancy case now waits for the viewport rendering update before measuring and capturing its phone view. The complete vacancy case passed with four variants and no provider clicks or page errors. In the same sequential check, native letter attachment and supervised application also settled from 392 px to 390 px and passed with their fixture sessions closed. [Raw hosted and local logs](data/webkit-vacancy-resize.tar.gz)

[Raw hosted logs and focused local evidence](data/linux-webkit-4320d2d6.tar.gz) · [File hashes](data/linux-webkit-4320d2d6.tar.sha256.json)

## Distinguish phone rendering and login cleanup from earlier UI events

On `44544d89`, latest résumé discovery selected the English résumé, read two
pages and restored its saved settings. The hosted check then measured the
phone viewport immediately after changing its size and failed at
`latest-resume-discovery-browser.mjs:92`. The original assertion passed in one
local run. The updated case measures after the browser's rendering update and
still requires the full page to fit. The focused Ubuntu 26.04 WebKit run
measured 390 px in the 390 px viewport and confirmed zero provider clicks.
[Hosted shard 7, lines 2427–2450](https://github.com/link-foundation/meta-sovereign/actions/runs/47699923771/job/146247789219)

Manual login attention cleared after the owner closed the tab. The older test
expected the fixture context to have finished closing at that point. The
service clears attention as soon as the tab closes, allows a short grace
period to detect browser disconnection, then saves the terminal receipt after
closing the browser context. The regression holds context cleanup open and
checks that the banner and attention API have cleared while the exact login
receipt still reports an active session. It then releases the context and
requires the saved `closed` receipt and the closed fixture. Both manual-login
scenarios passed on WebKit, with one focus of the owned tab and zero credential
reads, writes or submissions.
[Hosted shard 10, lines 2222–2236](https://github.com/link-foundation/meta-sovereign/actions/runs/47699923771/job/146247789184)

[Raw hosted excerpts and local runs](data/webkit-login-resume-timing.tar.gz)

## Measure the saved vacancy after phone layout

On `d874543b`, the native application and guard cases passed before the
saved-vacancy case failed at the immediate `scrollWidth` assertion after
changing the viewport to 390 × 900. The unchanged assertion also failed on
the matching local Ubuntu 26.04 WebKit fixture.
[Hosted shard 5, lines 2440–2450](https://github.com/link-foundation/meta-sovereign/actions/runs/47702721620/job/146255236431)

The saved-vacancy case now uses the shared phone viewport assertion, which
lets the browser process the resize and still requires the entire page to
fit. The complete job-application group measured 392 px immediately after
the 390 × 900 resize and 390 px after the rendering update. The focused
case captured the saved description and native review panel. It verified four locales,
exactly one application entry and submission, one lost-response request,
and zero submissions replayed by reload.
[Hosted logs, local reproduction and phone screenshot](data/webkit-saved-vacancy-resize.tar.gz)

## Verify the search words and idle timer before advancing the browser

On `7e95027a`, the latest résumé scenario selected the expected English résumé
but both HeadHunter fixture URLs omitted `text=Python`. The group still found
vacancies because its local provider returns them for a blank search as well.
The original input sequence passed once on matching Ubuntu 26.04 WebKit. A
separate input probe preserved the query on the wire when filling, typing, and
dispatching paired events. The hosted failure leaves the point where the query
was lost unconfirmed. [WebKit shard 8, lines 3103–3136](https://github.com/link-foundation/meta-sovereign/actions/runs/47722682493/job/146332732024#step:14:3109)

The latest résumé case now types through the browser keyboard after the controls
render and asserts the search words after typing, before starting discovery, in
the saved search, and in both outgoing URLs. If it fails, opt-in diagnostics
record input node identities, lengths, focus and disabled states. The focused
WebKit case passed with two provider fixture reads, zero native clicks, and
restoration without repeating the reads.

The passcode scenario on the same revision timed out waiting for the idle lock.
It advanced the clock as soon as the profile appeared. The idle timer is
registered in a separate effect, so the profile can become visible before the
timer starts. The fixture now waits for the opt-in timer event before advancing
the clock, then checks the unlock screen and the server's HTTP 423 response.
WebKit recorded the timer arming for one minute and requesting the lock after
90,111 ms of virtual idle time. Twelve focused passcode tests also passed.
[WebKit shard 10, lines 2053–2057](https://github.com/link-foundation/meta-sovereign/actions/runs/47722682493/job/146332732331#step:14:2054)

[Before and after passcode captures](../../screenshots/issue-56-passcode-idle)
and [hosted excerpts and focused logs](data/webkit-latest-resume-passcode.tar.gz).

Hosted WebKit on `a2977a7c` passed both revised checks. The résumé scenario
selected the English résumé, verified `Python` in both search URLs, and restored
the saved search without repeating provider reads. Passcode completed with
exit code zero after verifying the idle lock and HTTP 423 response.
[Résumé shard, lines 3103–3106](https://github.com/link-foundation/meta-sovereign/actions/runs/47733849184/job/146355388786#step:14:3105) · [Passcode shard, lines 2052–2055](https://github.com/link-foundation/meta-sovereign/actions/runs/47733849184/job/146355388858#step:14:2053)

## Measure the modern vacancy and other phone layouts after resizing

On `a2977a7c`, the delayed vacancy description passed and the modern vacancy
check failed its width assertion immediately after changing to 390 × 844.
The original assertion passed once in the matching local WebKit container.
The hosted job recorded the failed comparison without the measured widths.
[Hosted shard 2, lines 2803–2830](https://github.com/link-foundation/meta-sovereign/actions/runs/47733849184/job/146355388854#step:14:2814)

The modern vacancy check and the other fixtures with the same immediate
measurement now use the shared assertion after a browser rendering update.
The full vacancy group passed on Ubuntu 26.04 WebKit. The modern metadata
scenario measured 390 px before and after the update, verified four valid
variants and eight refusals, read its saved result through both Lino encodings,
and recorded zero provider clicks and page errors. The viewport probe verifies
that 391 px still fails the standard 390 px check. The marketplace retains its
existing 1 px tolerance, and the probe verifies that 392 px fails even with it.
The marketplace fixture and all six browser watcher cases also passed on
the same WebKit build.

[Hosted failure and focused runs](data/webkit-modern-vacancy-resize.tar.gz)

## Record the salary ladder receipt and native page sequence

Hosted WebKit on `bf13623d` failed the salary ladder's three-page receipt
assertion. Hosted Chromium passed the same case. The WebKit job log and
artifact contain the assertion message and fixture location. The observed
receipt and page sequence are missing, so the cause remains unconfirmed.
[WebKit failure, line 3116](https://github.com/link-foundation/meta-sovereign/actions/runs/47766024666/job/146461216781#step:14:3116) · [Chromium result, lines 2034–2036](https://github.com/link-foundation/meta-sovereign/actions/runs/47766024666/job/146461216790#step:14:2035)

The focused case passed on `d4b04abc` in the matching Ubuntu 26.04 container
with Playwright 1.65.2 and WebKit 27.2. The browser check now verifies the
fixture's actual search pages as well as the saved receipt. A failure reports
the observed page and salary parameters and up to 1,500 receipt characters.
The revised check passed on the same runner image. WebKit visited pages 0,
1 and 0 across two salary tiers, found four vacancies and recorded zero
provider clicks or replayed discovery after reload.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit MS_JOBS_DISCOVERY_DEBUG=1 node experiments/issue-56/salary-ladder-browser.mjs
```

[Hosted failure and focused runs](data/salary-ladder-pagination.tar.gz) · [File hashes](data/salary-ladder-pagination.tar.sha256.json)

## Format the Telegram screenshot comparison

The `6fbde557` lint job finished ESLint with zero errors and stopped at
`prettier --check .`. Prettier 3.10.2 flagged the Telegram rich-question case
study. A focused check reproduced the failure. Formatting the screenshot
table header and separator made the same check pass.
[Hosted lint log, lines 1118–1123](https://github.com/link-foundation/meta-sovereign/actions/runs/47779566803/job/146501411652#step:9:1121)

```sh
npx --no-install prettier --check docs/case-studies/issue-56/telegram-rich-questions.md
```

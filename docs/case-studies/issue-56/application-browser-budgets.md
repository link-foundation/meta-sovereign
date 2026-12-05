# Independent application browser budgets

PR: https://github.com/link-foundation/meta-sovereign/pull/57

The mandatory browser registry now separates long application workflows while
retaining every scenario and the existing deadlines. This corrects a cumulative
budget problem; all thirty unfinished original criteria remain required.

## Hosted reproduction

Run [44392503456](https://github.com/link-foundation/meta-sovereign/actions/runs/44392503456)
tests source `f34c800a53b6a2c7337677dc81c477642f88bfa7`. Its WebKit shard 4
[job 135121991350](https://github.com/link-foundation/meta-sovereign/actions/runs/44392503456/job/135121991350)
fails two groups. The preserved full log has 1,251 lines:

- Lines 1131–1144: both resume-visibility scenarios pass in 41,883 and 11,310 ms.
  The saved-refusal scenario then starts, including its three nested preview
  owners. The whole group expires after 180,112 ms without a final scenario receipt.
- Lines 1146–1161: feedback, collection and preview pass in 103,462, 32,199 and
  27,999 ms. Search starts with about twelve seconds left. The group expires after
  180,131 ms without an individual assertion failure.

The latter group allocates too little of its existing total budget to its final
independent workflow. The saved-refusal log does not establish which nested
operation took longest. Separating its independently owned preview scenarios
also exposes their own started/passed receipts in future hosted diagnostics.

## Retained coverage and verification

Feedback, native search routing, saved refusals and preview refusals now have
independent mandatory entries. Collection and ordinary vacancy preview remain
together. Resume visibility retains both visibility checks and unavailable
vacancies. Preview refusal no longer runs inside saved refusal. The complete
application registration contract requires all 37 scenarios exactly once.

The four appended entries bring the registry to 160. Both engines retain the same
eight disjoint shards, each with twenty entries. Each entry retains its existing
180-second limit and each job its 35-minute limit. No checks, assertions, locales,
owner-preservation rules or cleanup paths are removed.

```sh
python3 -B experiments/issue-56/application-browser-budgets-before.py
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/ci-browser-shards.test.js js/tests/ci-contracts.test.js js/tests/ci-native-focus.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit NODE_OPTIONS=--max-old-space-size=384 node js/tests/e2e-job-application-vacancy-skips-browser.mjs
```

The actual parent layout fails the two new registration requirements while eight
independent controls pass; every replaced source is restored in `finally`.
All 31 focused CI contracts pass. One isolated WebKit saved-refusal scenario
checks six link variants, durable recovery, refused reopening, four languages,
persisted clearing, zero submissions and closed owned browsers. Full browser and
runtime matrices remain hosted. The first parent replay's incorrect expected
control count is retained as a harness diagnostic and corrected to eight.

The [checksummed evidence archive](data/application-browser-budgets.tar.gz)
preserves the complete failed job log, downloaded artifact, actual parent/current
sources and finite verification logs. Successful published-source CI remains
required; passing registration contracts alone cannot establish a hosted pass.

## December 4 WebKit feedback and recruiter scenarios

The [WebKit shard 9 job](https://github.com/link-foundation/meta-sovereign/actions/runs/47271614701/job/144840428712)
at `cc22643a` reached the same 180-second subprocess deadline in the feedback
group. Log lines 1115–1128 show successful feedback (101,292 ms) and exact
recruiter (40,685 ms) checks before the runner stopped the reuse check. The
[Chromium job](https://github.com/link-foundation/meta-sovereign/actions/runs/47271614701/job/144840429153)
completed that group in 146,736 ms at lines 1372–1375. The same WebKit job
completed native search routing, delivery recovery, recruiter learning and
recruiter draft in 160,110 ms at lines 1145–1158.

Feedback retains its own mandatory entry. Exact recruiter replies and reuse
share a separate entry. Native search routing and delivery recovery stay
together, and recruiter learning and draft have their own entry. The two
appended entries go to shards 1 and 2. Both engines still run all 57
application scenarios exactly once, with 180 seconds per entry and 35 minutes
per hosted job.

`node --test --test-concurrency=1 js/tests/ci-browser-shards.test.js`
reproduces the missing separate budget in the earlier registry when run with
the updated assertion. All 15 registration and runner contracts pass after
the split. Exact hosted validation remains required.

The isolated feedback check passed in local WebKit build 2370 in 107,969 ms.
Chromium passed the revised exact-reply and reuse group in 38,961 and 36,439 ms.
In a local WebKit diagnostic, both native recruiter choices were present and
the fixture recorded zero sends after its role lookup expired. The fixture
now checks both exact button texts and the first choice's visibility before
scrolling. A later replay on the older local WebKit build expired earlier
while waiting for the application review to open. Recruiter reuse on the
workflow's pinned WebKit build still requires a hosted result.

The [evidence archive](data/application-browser-budgets-cc22643a.tar.gz)
preserves both hosted job logs, the failed WebKit artifact, the fixture diagnostics
and the before and after registration evidence.

## December 4 WebKit CV Save and workplace jobs

[WebKit shard 9](https://github.com/link-foundation/meta-sovereign/actions/runs/47373881436/job/145191647947)
at `730ac0b2` completed six CV Save scenarios before starting the HeadHunter
workplace job with about 21 seconds remaining. The shared subprocess reached its
180-second limit, as shown at lines 1094–1129 of the raw job log.

The seven checks now run in two mandatory groups within the existing
subprocess limit. The regular Save Watch checks share one group. Workplace
follow-up, experience review and the HeadHunter workplace job run in their
own group. Appending the new registry entry preserves the original shard
assignments. The focused registry assertion detected the seven-scenario
group on the parent. All 17 registration and runner contracts pass after
the split. Exact hosted WebKit validation remains pending.

In local Linux WebKit 2370, all three cases in the separated workplace group
passed in about 90 seconds. The final job recorded one accepted Save, one
discard and one retained draft, and rejected the ambiguous baseline.

The same hosted job reports a résumé proof wait at lines 1157–1179, a batch
transition wait at lines 1325–1344 and a VK sticker inspection refusal at
lines 1379–1404. Each is a separate failure.

[Hosted failure excerpts and local verification](data/cv-workplace-browser-budget.tar.gz) ·
[File hashes](data/cv-workplace-browser-budget.tar.sha256.json).

## Keep the résumé proof visible during status polling

The [hosted WebKit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47373881436/job/145191647947)
timed out waiting for the proof of the first confirmed résumé choice at lines
1157–1179. In local WebKit 2370, the native form also decoded the synthetic
Cyrillic title as Windows-1252 even though the fixture sent a UTF-8 header.
Declaring UTF-8 inside that document restored the Cyrillic title. The focused
scenario checks the actual native radio value and title before reading the
owner's later choice.

The local request trace then reproduced the proof timeout. The confirmed
mutation returned a Russian export proof. A successful periodic status read
returned the same application and revision without an action proof, replacing
the proof before the scenario could observe it.

The client now retains the already-validated proof across background reads of
the same application, revision, review state and observed choice. A changed
revision, an explicit action or a fresh client still requires current evidence.
The proof remains in memory. Application delivery and the saved record are
independent of this presentation.

The controller regression fails before the fix and passes afterward. A
production-bundle WebKit replay waits for a successful automatic status
response after the choice. The parent loses the proof and the repaired client
keeps it visible. The repaired run also preserves the two owner fields,
recognizes the later native choice, refuses three unsafe targets, verifies
four locale reloads and closes both browsers with zero application sends.

[Before the fix](../../screenshots/issue-56-resume-proof-status/before.png) ·
[After the fix](../../screenshots/issue-56-resume-proof-status/after.png) ·
[Playwright at 390 CSS pixels](../../screenshots/issue-56-resume-proof-status/phone.png) ·
[Log archive](data/resume-proof-background-status.tar.gz) ·
[File hashes](data/resume-proof-background-status.tar.sha256.json).

## Trace the other shard 9 failures

The hosted batch confirmed the first delivery. Its native browser opened
vacancy `456`, while the shared batch receipt on screen still showed `123`
at the assertion deadline. The isolated Linux WebKit run completed both
fixture deliveries, including one manual submission. It also checked both
revisits, follow while a status request was pending and read-only recovery
after reload. Failure diagnostics now record bounded batch status and
mutation receipts for comparison with the native document.

The first hosted VK sticker inspection returned an unsuccessful response.
The isolated Linux WebKit scenario loaded 103 usable stickers and two
greeting IDs, kept the saved collection choice and observed zero messages
sent. The failure assertion now reports the operation, HTTP status and
application code. The underlying hosted batch and VK failures still need
verification.

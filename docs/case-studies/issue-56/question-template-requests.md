# Review added requests in saved question templates

A saved wildcard could absorb `Please book a time` and reuse the answer approved for `Do you have experience?`. It could also erase punctuation between skipped words, which hid an additional question clause. The published Automation preview displayed the complete incoming message alongside `Five years.` and marked the old answer approved. [Parent matcher](https://github.com/link-foundation/meta-sovereign/blob/58ca11bf40faad9417a9dba84585e747eeb5294b/js/src/automation/question-match.js#L29-L54).

Wildcard matching now inspects the original punctuation in the skipped text and shares the invitation and action recognizers with notice policy. Tests cover added calls, forms, assignments, invitations and questions in English, Russian, Hindi and Chinese. Literal request wording already saved in the template and ordinary variations such as `formal experience` still match. Structured provider link checks remain in the existing shared review path. The pinned HeadHunter reference treats added questions and instructions as independent work. [Pinned intent rules](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/chat-answers.mjs#L425-L470).

## Reproduce and verify

In **Automation → Questions and answers**, save `Do you have experience? …` with `Five years.` approved. Inspect the synthetic HeadHunter conversation containing `Do you have experience? Please book a time.` on the published bundle. The old preview shows an approved pattern match. The revised preview preserves the incoming text, shows **No matching answer** and **Review required before automatic sending**, and leaves the reply empty. The shared automation planner emits zero drafts for this input across HeadHunter, Telegram, VK, email, Facebook and WhatsApp fixtures.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/{question-template-workflows,question-template-links,question-language,question-notice-policy,question-notices,question-subjects,ci-contracts}.test.js
RUN_BROWSER_E2E=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node --max-old-space-size=384 experiments/issue-56/question-template-request-browser.mjs
```

The parent reproduces four focused regressions and the approved browser preview. The revised source passes 62 focused Node and 42 Deno checks, including CLI, offline planning, both Lino encodings, notice policy and the existing link and subject constraints. The registered Chromium scenario confirms zero native sends. Existing Chromium scenarios confirm that a matching template can still be sent once with explicit approval and that a changed destination still requires review. At 390 × 844, independent Playwright MCP verifies an empty reply, a disabled send, no page exceptions or horizontal overflow, and only the save and inspect requests. The native fixture closes with zero clicks and sends.

![Before, the extra booking request inherits the old template answer and approval](../../screenshots/issue-56-template-request-before.png)

![After, the incoming request remains visible and the reply stays empty for review](../../screenshots/issue-56-template-request-after.png)

[Evidence archive](data/question-template-requests.tar.gz) · [Entry hashes](data/question-template-requests.tar.sha256.json). QA04 still requires the remaining provider contexts and behavioral verification in [PR 57](https://github.com/link-foundation/meta-sovereign/pull/57).

## A question mark moves to a different clause

Save `Do you have experience? …` with `Five years.` approved. Inspect a native fixture conversation containing `Do you have experience. Does Tuesday work for you?`. The published matcher compared the number of question marks and stripped the terminal mark from the skipped text. It granted template approval and prefilled `Five years.` for the new question. The same error appeared in the CLI and text Lino preview. The browser showed the source text, the saved answer and an available Send action.

The shared matcher now binds question marks and sentence breaks where the owner saved them. A wildcard can still qualify a single question, include an ordinary acknowledgment after a saved question mark, or use a dotted abbreviation such as `a.m.`. The final question mark can be omitted after the complete wording. Additional clauses introduced by common conjunctions and commas go through the existing question recognizer. All matches still require the existing subject and full-link checks.

The current preview displays **No matching answer** and **Review required before automatic sending.** It preserves the complete incoming wording, empties the reply and disables Send. The owned browser fixture observes zero sends. Six shared provider fixtures emit zero drafts, and 60 focused checks pass in each runtime. Independent Playwright MCP at 390 × 844 observes only the Save and Inspect mutations, an empty reply, disabled Send, zero page exceptions and no horizontal overflow. Its console reports the fixture favicon 404. Both browser contexts close. The localized regression covers the Hindi danda, the Chinese full stop and full-width question mark, and Russian question variants.

```sh
node --test --test-concurrency=1 js/tests/{question-template-workflows,question-template-links,question-language,question-context,question-matching-options,question-automation}.test.js
RUN_BROWSER_E2E=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-template-boundaries node experiments/issue-56/question-template-request-browser.mjs --boundary
```

![Before, the template approves the extra question and fills the old reply](../../screenshots/issue-56-template-boundaries/boundary-guard-before-phone.png)

![After, the preview shows no matching answer and leaves the draft empty](../../screenshots/issue-56-template-boundaries/boundary-guard-after-phone.png)

[Evidence archive](data/question-template-boundaries.tar.gz) · [Entry hashes](data/question-template-boundaries.tar.sha256.json). Exact hosted checks and the remaining QA04 provider contexts stay open.

## A word-prefix wildcard absorbs a new request

In **Automation → Questions and answers**, save `您有相关经验*？` with `五年。` approved. Inspect HeadHunter fixture conversation `7`, which contains `您有相关经验请发送简历？`. The first question asks about relevant experience. The extra words request a résumé. On `5978e619`, the preview shows **Pattern match**, displays the approved answer and enables Send. The direct matcher, CLI/offline control test, both Lino encodings and the shared-provider regression reproduce the inherited approval. [Parent matcher](https://github.com/link-foundation/meta-sovereign/blob/5978e619e28676a6a456818730be9bc59a84b6da/js/src/automation/question-match.js#L73-L86).

The prefix check accepted any remaining characters within the token. Contiguous Chinese text and hyphenated words kept the new request in that token, outside the earlier checks for wildcard spans. The matcher now checks the remaining characters with the shared question, invitation and action recognizers. It recognizes an attached Chinese request after a question particle and inspects clause starts across internal joiners. Ordinary inflection, a final Chinese question particle and wording already fixed by the owner still match.

The revised preview retains the full incoming text, shows **No matching answer** and **Review required before automatic sending**, leaves the draft empty and disables Send. Shared HeadHunter, Telegram, VK, email, Facebook and WhatsApp fixtures produce zero drafts for the joined request. The focused set passes 88 checks on each of Node and Deno. The production Chromium fixture passes at 1180 × 950 and 390 × 844. Independent Playwright MCP at 390 × 844 observes only the Save and Inspect POSTs, both HTTP 200, with no page exceptions or horizontal overflow. Its console reports one fixture favicon 404. Both browsers close and the synthetic provider records zero interaction clicks and zero sends.

```sh
node --test --test-concurrency=1 js/tests/{question-template-workflows,question-template-links,question-language,question-context,question-matching-options,question-notice-policy,question-automation,ci-contracts}.test.js
RUN_BROWSER_E2E=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-template-word-prefix node experiments/issue-56/question-template-request-browser.mjs --prefix
```

![Before, the request for a résumé inherits approval and the old reply](../../screenshots/issue-56-template-word-prefix/prefix-guard-before-phone.png)

![After, the full request remains visible with an empty reply and disabled Send](../../screenshots/issue-56-template-word-prefix/prefix-guard-after-phone.png)

[Evidence archive](data/question-template-word-prefix.tar.gz) · [Entry hashes](data/question-template-word-prefix.tar.sha256.json). Authenticated provider contexts and exact hosted verification remain open for QA04.

## An assessment or delivery request follows an approved question

Save `Do you have experience? …` with the approved answer `Five years.` in **Automation → Questions and answers**. Inspect the synthetic HeadHunter conversation containing `Do you have experience? Please take the coding assessment.` On `ad4ec296`, the wildcard treats the assessment as extra wording. The old answer fills the reply and the saved rule still shows **Approved and complete**. The parent direct matcher, CLI and both Lino encodings reproduce the inherited approval. [Parent intent rules](https://github.com/link-foundation/meta-sovereign/blob/ad4ec2969cd63be1f8bf42db05cb564ad25c7674/js/src/automation/question-action-intent.js).

The shared matcher recognizes bounded assessment, answer-delivery and meeting requests in skipped text. The same guard keeps these requests out of passive acknowledgement and rejection handling. Tests cover English, Russian, Hindi and Chinese. Ordinary wording such as `coding assessment experience` and assessment instructions already present in the saved pattern still qualify for the same match.

Node and Deno each pass 71 focused checks. The provider planner produces zero drafts for the added assessment in its HeadHunter, Telegram, VK, email, Facebook and WhatsApp fixtures. The Chromium comparison retains the exact incoming question, leaves the reply blank and disables Send. An independent Playwright MCP run at 390 × 844 verifies a successful Save and Inspect, an empty reply and no horizontal overflow. Both fixtures record zero provider sends. The MCP console reports the fixture's missing favicon.

```sh
node --test --test-concurrency=1 js/tests/{question-template-workflows,question-template-links,question-notices,question-notice-policy,ci-contracts}.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-template-assessment node experiments/issue-56/question-template-request-browser.mjs --assessment
```

![Before, the old experience answer fills the reply after a coding assessment is added](../../screenshots/issue-56-template-assessment/assessment-guard-before-phone.png)

![After, the assessment stays visible and the reply remains empty pending review](../../screenshots/issue-56-template-assessment/assessment-guard-after-phone.png)

[Evidence archive](data/question-template-assessment.tar.gz) · [Entry hashes](data/question-template-assessment.tar.sha256.json). Authenticated provider contexts and exact hosted verification remain open for QA04.

## Arabic question punctuation marks an added clause

Save `Do you have experience? …` with the approved answer `Five years.` in **Automation → Questions and answers**. Inspect the fixture conversation containing `Do you have experience? متى يمكنك البدء في العمل معنا؟`. The Arabic question asks when the candidate can start working with the team. On `b851f083`, the shared matcher drops the Arabic question mark and lets the wildcard absorb the extra question. The browser fills the approved experience answer and enables Send.

The matcher now treats the Arabic question mark as the same clause boundary as the ASCII and full-width marks. The shared question recognizer also identifies an explicit Arabic question when it appears alone. An owner-approved Arabic template still matches a single question with either an Arabic or an ASCII mark. Ordinary acknowledgments after the saved question still match.

Five focused checks fail against the parent. Node, Deno and Bun each pass all 71 focused checks with the fix, including CLI planning, both Lino encodings and six provider fixtures that create zero drafts for the added question. Chromium preserves the full incoming text, leaves the reply empty and disables Send. Playwright MCP verifies that state at 390 × 844 with no page exceptions or horizontal overflow. The MCP console records a favicon 404 and a cache-write error for the app bundle. The fixture closes with zero provider clicks and sends.

```sh
node --test --test-concurrency=1 js/tests/{question-template-workflows,question-language,question-template-links,question-notice-policy,question-automation}.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome node experiments/issue-56/question-template-request-browser.mjs --arabic-question
```

![Before, the additional question inherits approval and fills the experience answer](../../screenshots/issue-56-template-arabic-boundary/arabic-question-guard-before-phone.png)

![After, the full message remains visible with an empty reply and disabled Send](../../screenshots/issue-56-template-arabic-boundary/arabic-question-guard-after-phone.png)

[Evidence archive](data/question-template-arabic-boundary.tar.gz) · [Entry hashes](data/question-template-arabic-boundary.tar.sha256.json). Exact hosted verification and the remaining authenticated contexts stay open for QA04.

## A meeting request follows an approved question

In **Automation → Questions and answers**, save `Do you have experience? …` with `Five years.` approved. Inspect the synthetic recruiter message `Do you have experience? Let’s hop on Zoom tomorrow.` The previous preview displayed **Pattern match**, filled in the saved answer and enabled Send.

The shared request recognizer now holds explicit meeting and dial-in requests that were added to the saved wording. The checks cover English, Russian, Hindi and Chinese. Ordinary references to meeting software and a meeting request already covered by the saved pattern still match.

Five regressions fail on the parent across the matcher, notice policy, CLI, Lino and shared provider planning. Node, Deno and Bun each pass all 44 focused checks with the fix. The corrected Chromium preview displays **No matching answer** and **Review required before automatic sending** and leaves Send disabled. Playwright MCP verifies the empty reply at 390 × 844 with no page exceptions or horizontal overflow. The fixture logged a missing favicon and closed with zero clicks and sends.

```sh
node --test --test-concurrency=1 js/tests/{question-template-workflows,question-template-links,question-notices}.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/question-template-request-browser.mjs --meeting
```

![Before, the additional Zoom invitation inherits the approved answer](../../screenshots/issue-56-template-meeting/meeting-guard-before-phone.png)

![After, the full message remains visible and the empty reply requires review](../../screenshots/issue-56-template-meeting/meeting-guard-after-phone.png)

[Evidence archive](data/question-template-meeting.tar.gz) · [Entry hashes](data/question-template-meeting.tar.sha256.json). Authenticated provider contexts and hosted verification remain open for QA04.

## Keep explicit boundaries in exact matches and learned answers

Save and approve an answer to `Do you have experience or can you learn quickly?`. Inspect `Do you have experience? Or can you learn quickly?` in Automation. At `6562bac7`, the shared planner discarded the extra question mark, labeled the changed message as an exact match and prefilled the approved draft. Accepted summaries could also supply a choice for the changed question, while the archive learner grouped replies to both messages in the same rule.

The shared matcher retains question marks between words and recognizes ASCII, Arabic and full-width marks. The final mark remains optional, and repeated marks in the same position do not create an additional clause. Same-word changes in question boundaries also leave the reply empty under both similarity algorithms. The repetition guard and accepted-summary lookup compare the same boundaries, and archive and Forms proposals retain separate counts and source IDs for separately observed answers. An existing learned identifier stays with its displayed question and approval. The update preserves historic counts and evidence already saved under that identifier.

The exact-match, CLI, Lino and provider-planning checks fail on the original code. Separate regressions reproduce the summary selection, mistaken repetition and combined archive and scoped Forms groups. All 87 focused checks pass on Node and on Deno. The fixed provider planner emits zero drafts for the changed question across HeadHunter, Telegram, VK, email, Facebook and WhatsApp. Chromium and WebKit inspection record zero sends and leave Send disabled. In the independent Chromium check the 390-pixel review fits the phone viewport.

```sh
node --test --test-concurrency=1 js/tests/question-template-workflows.test.js js/tests/question-archive.test.js js/tests/question-summary-choice.test.js js/tests/question-repeated-answer.test.js js/tests/forms-questionnaire-learning.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium node experiments/issue-56/question-template-request-browser.mjs --exact-boundary
```

![Before, Exact match prefills the saved reply for the changed question](../../screenshots/issue-56-exact-question-boundary/before.png)

![After, the changed question requires review and the reply remains empty](../../screenshots/issue-56-exact-question-boundary/after.png)

The archived Playwright log records an existing CSS deprecation warning and the fixture's missing favicon. It records no page exceptions. Authenticated provider execution and hosted checks remain open for QA02, QA04, QA06 and QA20. [Evidence archive](data/exact-question-boundary.tar.gz) · [Entry hashes](data/exact-question-boundary.tar.sha256.json)

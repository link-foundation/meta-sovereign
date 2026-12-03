# HeadHunter chat opt-outs across Chat and the native browser

Imported HeadHunter browser conversations use IDs such as `web:7`. The
native watcher uses `7` for the same conversation. At parent `741ed808`,
choosing a suggested answer or acknowledging an inactive conversation could
still send after the owner opted out that chat in the common settings. The
native guard compared the two spellings literally.

The shared consent check now recognizes both spellings of a HeadHunter web
chat. The change applies in both directions and keeps the original saved
entry for display and removal. Opt-outs for official HeadHunter API IDs,
another provider, another web chat and a person remain exact.

The regression saves an acknowledged opt-out during native preparation.
On the parent, both native scenarios issued a send and returned a synthetic
provider receipt. The shared-send scenario also missed the refused target.
The fixed native scenarios issue zero sends. The shared-send scenario verifies
both stored spellings and permits the separately scoped conversations.

```sh
node --test --test-concurrency=1 js/tests/consent-browser-answer.test.js js/tests/consent-browser-send.test.js js/tests/consent-provider.test.js js/tests/safety-person.test.js js/tests/question-notice-watch.test.js
deno test -A js/tests/consent-browser-answer.test.js js/tests/consent-browser-send.test.js js/tests/consent-provider.test.js js/tests/safety-person.test.js js/tests/question-notice-watch.test.js
```

Node and Deno passed 118 focused checks each. The native fixture exercises
the production guard and sender adapter with a simulated browser. QA19 and
QA20 remain open for the full provider audit.

## Notice policy overrides

The separate notice policy had the same mismatch. On `670fbd58`, a queued
native acknowledgement sent after the owner changed that chat to review in
common Chat. Both ID spellings now resolve to the same web-chat policy.
Nonconflicting saved fields carry through from either spelling. When older
records disagree on a decision, that decision returns to review. Two different
rejection texts also hold automatic rejection replies for review.

Three focused checks fail on the parent. The watcher fixture records the
unwanted acknowledgement in the failure. Node and Deno each pass 117 focused
checks on the fixed source, including zero sends after the policy change,
slot release, conflicting saved records and separate provider and API IDs.

```sh
node --test --test-concurrency=1 js/tests/question-notice-policy.test.js js/tests/question-notice-policy-controls.test.js js/tests/question-notice-watch.test.js js/tests/question-unread-notices.test.js js/tests/question-notices.test.js js/tests/consent-browser-answer.test.js js/tests/safety-person.test.js
deno test -A --no-check js/tests/question-notice-policy.test.js js/tests/question-notice-policy-controls.test.js js/tests/question-notice-watch.test.js js/tests/question-unread-notices.test.js js/tests/question-notices.test.js js/tests/consent-browser-answer.test.js js/tests/safety-person.test.js
```

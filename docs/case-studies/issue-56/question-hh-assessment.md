# HeadHunter negotiation assessment links

A saved answer can match the visible wording of a HeadHunter negotiation message while the provider also includes a test or questionnaire button. The legacy negotiation response carries those buttons in `assessments[].actions[].alternate_url`. HeadHunter deprecates the endpoint, but previously imported records can still contain this metadata. [HeadHunter OpenAPI specification](https://api.hh.ru/openapi/specification/public)

The importer previously retained the raw response and dropped the action destinations from the shared question plan. The exact approved answer could therefore be selected with automatic delivery enabled. The importer and the historical-record reader now preserve bounded HTTP(S) assessment destinations with the original path and query. The shared plan shows the destination as text and requires review. A destination-only edit or removal invalidates an existing approval. Missing, malformed or oversized assessment metadata holds the question before planning. Ordinary messages without assessments still use the existing behavior.

## Reproduction and verification

```sh
python3 -B experiments/issue-56/question-api-links-parent.py --hh-assessment
node --test --test-concurrency=1 js/tests/question-hh-assessment.test.js
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-hh-assessment python3 -B experiments/issue-56/question-api-links-parent.py --hh-assessment --browser
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-hh-assessment node experiments/issue-56/question-hh-assessment-browser.mjs
```

In the pinned parent `0abc6767`, all four focused regressions fail and Chromium shows the saved answer without the assessment or a review requirement. Node and Deno passed 41 checks each. They verify old and current record shapes, changed destinations, private-link learning refusal, explicit confirmation, duplicate refusal and the shared CLI and text/binary Lino preview.

Chromium, WebKit and independent Playwright MCP show the literal link and review requirement at phone width. The fixture records zero sends and makes no live provider calls. The MCP run records one fixture favicon 404 and no page exceptions. [Evidence archive](data/question-hh-assessment.tar.gz) · [File hashes](data/question-hh-assessment.tar.sha256.json)

![Earlier phone preview omits the assessment destination](../../screenshots/issue-56-question-hh-assessment/before-phone.png)

![Corrected phone preview shows the destination and requires review](../../screenshots/issue-56-question-hh-assessment/after-phone.png)

QA04 remains open for the full authenticated provider and context coverage.

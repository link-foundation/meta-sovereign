# LinkedIn destinations in question review

LinkedIn message exports can carry attachment URLs separately from the question. A saved answer could pass automatic review while the attachment was visible only in the archive's media fields. The Posts API also supplies a separate article URL in `content.article.source`. LinkedIn's account export help describes the available downloads but does not publish an attachment cell grammar. [LinkedIn account data help](https://www.linkedin.com/help/linkedin/answer/a1339364/downloading-your-account-data) · [LinkedIn Posts API](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-2026-11&tabs=http)

The importer retains literal HTTP(S) attachment URLs with validated boundaries, including punctuation and query bytes. Unknown metadata, an ambiguous separator or an invalid URL holds the question. The Posts API maps article destinations into the same review evidence. The preview presents exact destinations as plain text and invalidates a reviewed answer if a destination changes or disappears. A private access URL cannot teach a reusable answer. Earlier imports can recover complete attachment URLs that they retained. Reimport is required when the earlier parser truncated or discarded attachment details.

## Reproduction and verification

```sh
python3 -B experiments/issue-56/question-api-links-parent.py --linkedin
node --test --test-concurrency=1 js/tests/question-linkedin-links.test.js
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-linkedin-links python3 -B experiments/issue-56/question-api-links-parent.py --linkedin --browser
RUN_BROWSER_E2E=1 QUESTION_SCREENSHOT_DIR=docs/screenshots/issue-56-question-linkedin-links node experiments/issue-56/question-linkedin-links-browser.mjs
```

On parent `01832a0f`, the Chromium Automation preview omitted the destination and an exact saved answer could pass automatic review. The corrected browser renders the exact destination and requires review. The focused checks cover the CLI, both Lino encodings, changed or removed links, malformed attachment cells, historical imports, and the Posts API projection. The provider browser group includes the LinkedIn preview. A separate Playwright MCP phone check verified the URL as non-clickable text, zero page exceptions, zero sends and fixture shutdown. [Evidence archive](data/question-linkedin-links.tar.gz) · [File hashes](data/question-linkedin-links.tar.sha256.json)

![Earlier preview omits the LinkedIn attachment destination](../../screenshots/issue-56-question-linkedin-links/before-phone.png)

![Corrected preview shows the destination and requires review](../../screenshots/issue-56-question-linkedin-links/after-phone.png)

## Long destinations at phone width

Open the LinkedIn attachment preview at 390 pixels with an extended query value. On the earlier stylesheet the code block carried a wrapping class with no corresponding rule. The URL extended past the preview card and increased the document to 610 pixels. The hosted Chromium provider check also failed its viewport assertion on `1350f87f`. The shared question evidence now wraps destinations within the available width while preserving each character and the review requirement.

The focused Chromium and WebKit checks verify the complete displayed destination, the review state and the viewport at desktop and phone widths. Independent Playwright MCP measured four lines of literal URL text and a 390-pixel document within a 390-pixel viewport, with no page exceptions and zero sends. The fixture closed after the browser. The browser reported one missing favicon. [Browser scenario](../../../experiments/issue-56/question-linkedin-links-browser.mjs) · [Hosted failure and logs](ci-hosted-fixtures.md#desktop-archive-selection-and-repeated-send-receipts-on-1350f87f)

| Before                                                                                                               | After                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ![Earlier URL extends beyond the phone viewport](../../screenshots/issue-56-question-linkedin-wrap/before-phone.png) | ![Exact destination wraps inside the preview](../../screenshots/issue-56-question-linkedin-wrap/after-phone.png) |

QA04 remains open for its complete authenticated provider and context coverage.

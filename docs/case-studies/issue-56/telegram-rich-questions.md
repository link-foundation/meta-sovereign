# Telegram rich destinations in question review

Preview the saved “Do you have experience?” rule against a native Telegram rich message whose answer text is unchanged and whose anchor has an assignment destination. The earlier preview omitted the destination and approved the exact match for automatic delivery.

The shared preview now binds native rich anchors, inline buttons and contact destinations to the exact text. It keeps URL bytes, order and repeated destinations. The question planner refuses a still-streaming rich message, unknown URL fields, malformed destinations and stale text. A URL-only edit invalidates the prepared answer at final confirmation. Ordinary plain rich text still follows the saved rule.

The stored native records use the repository's [Telegram layer 232 types](../../../js/src/sources/telegram-api/layer-232.tl) and the existing [Telegram rich layout reader](../../../js/src/sources/telegram-instant-view-shape.js).

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
deno test -A js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --rich --screenshots
```

Three focused checks reproduced the omission, including a URL nested in a rich button and invalid metadata that left the turn eligible. Twenty-one checks passed in each of Node and Deno after the correction. The test runner routes actual CLI and both Lino encodings through the shared planner. Chromium, WebKit and Playwright MCP confirm the review with zero sends. The independent 390 px check records no page exceptions or horizontal overflow. Browser runs use an isolated Telegram record and a send stub. Authenticated receipt and rich Telegram Desktop archive import remain open. [Evidence](data/telegram-rich-questions.tar.gz) · [File hashes](data/telegram-rich-questions.tar.sha256.json).

| Before                                                                                                                  | After                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ![Exact match shows approval without the rich URL](../../screenshots/issue-56-telegram-rich-questions/before-phone.png) | ![Exact match lists the rich URL and requires review](../../screenshots/issue-56-telegram-rich-questions/after-phone.png) |

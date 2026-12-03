# Contact destinations in saved question templates

At `f3db6767`, save `Do you have Team* experience?` with an answer approved for automatic sending. Inspect `Do you have Team@example.test experience?` in Browser Chat review. The previous matcher admits the added mailbox as part of the wildcard and shows “Approved and complete.” It also treats a case change in the path of a scheme-relative URL as an exact match.

The shared matcher now accounts for bare mailboxes and scheme-relative URLs before it normalizes wording or processes wildcards. A changed mailbox local part or URL path requires review. Ordinary wording and unchanged destinations retain their existing match behavior. The same text extraction keeps contact destinations in notice and hidden-link review. The composer still uses its existing HTTP preview rules.

```sh
node --test --test-concurrency=1 js/tests/question-template-links.test.js js/tests/question-hidden-links.test.js js/tests/question-unread-notices.test.js
deno test -A js/tests/question-template-links.test.js js/tests/question-hidden-links.test.js js/tests/question-unread-notices.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/question-template-contact-browser.mjs
```

Three regressions failed on the parent. The focused set passed in Node and Deno. The new browser case is part of the hosted question-templates group. In isolated Chromium, the actual review switches from “Pattern match” to “Approximate match” with a required review. Independent Playwright MCP reproduced the result at phone width with no overflow or page exceptions. The favicon request returned 404. The fixture recorded zero clicks or sends and closed its resources. Authenticated provider verification and the rest of QA04 remain open.

| Before                                                                                                                         | After                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Pattern match shows approved and complete](../../screenshots/issue-56-template-contact-guard/contact-guard-before-phone.png) | ![Approximate match requires review before automatic sending](../../screenshots/issue-56-template-contact-guard/contact-guard-after-phone.png) |

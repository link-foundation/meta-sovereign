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

## Review a phone number written as ordinary text

Save `Can we use … to submit?` with an approved answer, then inspect `Can we use +1 (202) 555-0100 to submit?` in Browser Chat review. At `98d87a6b`, the wildcard accepts the number and presents an approved reply. Both the extraction test and the provider-plan test reproduce the unsafe match.

The shared review scanner preserves explicit plus-prefixed numbers of eight to fifteen digits, including ordinary grouping spaces, parentheses, hyphens and dots. The matcher compares the visible destination before normalizing the question. A number added inside a wildcard requires review, and changing the presence of the leading plus cannot turn a changed destination into an exact match. Explicit `tel:` links and provider link metadata continue through their existing routes. Other numeric text and HTTP previews retain their respective rules. [Global number syntax](https://www.rfc-editor.org/rfc/rfc3966.html#section-5.1.4) · [Telegram phone message entities](https://core.telegram.org/bots/api#messageentity)

```sh
node --test --test-concurrency=1 js/tests/question-template-links.test.js js/tests/question-hidden-links.test.js js/tests/question-unread-notices.test.js
deno test -A js/tests/question-template-links.test.js js/tests/question-hidden-links.test.js js/tests/question-unread-notices.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node experiments/issue-56/question-template-phone-browser.mjs
```

Fifty-two focused cases pass in Node and Deno. Provider plans cover HeadHunter, Telegram, VK, email, Facebook and WhatsApp. The routed WebKit and Playwright MCP Chromium inspections leave the answer empty, disable Send and record zero clicks or sends in the synthetic provider. Authenticated provider verification and the other QA04 scenarios remain open.

| Approved pattern in the previous review                                                                            | Phone number held for review                                                                                   |
| ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| ![Pattern match shows the approved answer](../../screenshots/issue-56-template-phone/phone-guard-before-phone.png) | ![No matching answer and Send disabled](../../screenshots/issue-56-template-phone/phone-guard-after-phone.png) |

[Focused results and browser logs](data/phone-destination-review.tar.gz)

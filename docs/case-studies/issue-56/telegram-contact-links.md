# Telegram contact destinations in question review

On `b00840d4`, preview the saved-answer automation against a Telegram Bot message with a `phone_number` entity for `+1 (202) 555-0146`. The previous build showed “Approved and complete” and omitted the destination. The same gap affected Telegram email entities and their MTProto and Desktop-export equivalents. Bot API entity offsets are expressed in UTF-16. [Telegram Bot API](https://core.telegram.org/bots/api#messageentity)

The Telegram adapters now preserve the `mailto:` and `tel:` destinations with their source messages. The original message text is retained. The extractor checks exact entity ranges and archive segments, and refuses conflicting metadata. The shared planner requires review when a saved answer would otherwise inherit approval for a newly supplied destination. The native preview shows the phone destination as text.

```sh
node --test --test-concurrency=1 js/tests/question-api-links.test.js js/tests/question-hidden-links.test.js js/tests/question-template-links.test.js
deno test -A js/tests/question-api-links.test.js js/tests/question-hidden-links.test.js js/tests/question-template-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-contact-links-browser.mjs --screenshots
```

Three focused regressions failed on the parent. The combined set passed 32 checks in each runtime, and the Chromium scenario also runs in the hosted templates group. The browser fixture recorded a required review and zero sends. Independent Playwright MCP verified the literal destination and no horizontal overflow at phone width. Authenticated provider verification and the rest of QA04 remain open.

| Before                                                                                                         | After                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| ![Exact match shows approved and complete](../../screenshots/issue-56-telegram-contact-links/before-phone.png) | ![Exact match shows the phone destination and requires review](../../screenshots/issue-56-telegram-contact-links/after-phone.png) |

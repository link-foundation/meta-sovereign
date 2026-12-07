# Telegram button destinations in question review

Preview the approved “Do you have experience?” rule against a Telegram message with an inline URL button. At `cc22643a`, the preview showed the approved answer without the destination and considered it ready for automatic delivery. The visible message text matched the rule exactly.

The shared preview now shows the literal button destination as text and requires fresh review. Changing only that destination invalidates a prepared answer. The source reader covers Bot API text and captions, the legacy and nested MTProto markup, and Telegram Desktop JSON exports. URL, login and web app destinations enter the review in keyboard order. Opaque callback data stays out of the preview.

The field shapes come from the [Bot API keyboard specification](https://core.telegram.org/bots/api#inlinekeyboardbutton), [MTProto inline markup](https://core.telegram.org/constructor/replyInlineMarkup) and [Telegram Desktop JSON exporter](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp).

```sh
node --test --test-concurrency=1 js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
deno test -A js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --screenshots
```

Six regressions failed before the change. The focused set passed 16 checks each in Node and Deno, including the shared CLI, text and binary Lino and one-time confirmed delivery to a local send stub. Chromium and WebKit showed the destination and stayed at zero sends. Independent Playwright MCP reproduced the review at 390 px with no horizontal scrolling or page exceptions. Its console recorded a missing fixture favicon. Authenticated receipt and the remaining QA04 contexts are open.

[Focused evidence archive](data/telegram-question-buttons.tar.gz) · [SHA-256 manifest](data/telegram-question-buttons.tar.sha256.json)

| Before                                                                                                                      | After                                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| ![Exact match shows approval without the button URL](../../screenshots/issue-56-telegram-question-buttons/before-phone.png) | ![Exact match lists the button URL and requires review](../../screenshots/issue-56-telegram-question-buttons/after-phone.png) |

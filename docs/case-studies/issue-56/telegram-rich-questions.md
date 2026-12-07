# Telegram rich destinations in question review

Preview the saved “Do you have experience?” rule against a native Telegram rich message whose answer text is unchanged and whose anchor has an assignment destination. The earlier preview omitted the destination and approved the exact match for automatic delivery.

The shared preview now binds native rich anchors, inline buttons and contact destinations to the exact text. It keeps URL bytes, order and repeated destinations. The question planner refuses a still-streaming rich message, unknown URL fields, malformed destinations and stale text. A URL-only edit invalidates the prepared answer at final confirmation. Ordinary plain rich text still follows the saved rule.

The stored native records use the repository's [Telegram layer 232 types](../../../js/src/sources/telegram-api/layer-232.tl) and the existing [Telegram rich layout reader](../../../js/src/sources/telegram-instant-view-shape.js).

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
deno test -A js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --rich --screenshots
```

Three focused checks reproduced the omission, including a URL nested in a rich button and invalid metadata that left the turn eligible. Twenty-one checks passed in each of Node and Deno after the correction. The test runner routes actual CLI and both Lino encodings through the shared planner. Chromium, WebKit and Playwright MCP confirm the review with zero sends. The independent 390 px check records no page exceptions or horizontal overflow. Browser runs use an isolated Telegram record and a send stub. Authenticated receipt remains open. [Evidence](data/telegram-rich-questions.tar.gz) · [File hashes](data/telegram-rich-questions.tar.sha256.json).

| Before                                                                                                                  | After                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ![Exact match shows approval without the rich URL](../../screenshots/issue-56-telegram-rich-questions/before-phone.png) | ![Exact match lists the rich URL and requires review](../../screenshots/issue-56-telegram-rich-questions/after-phone.png) |

## Rich messages in Telegram Desktop exports

Telegram Desktop saves rich messages under `rich_message`. Import a JSON chat containing a paragraph with a `text_link` whose visible text matches the saved rule, then open its Automation preview. The earlier parser imported an empty body, so the preview showed zero candidates. The importer now recovers the visible question and lists the literal destination for review. A URL-only edit invalidates the prepared answer at final confirmation. [Pinned Telegram Desktop JSON exporter](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp).

The focused checks use a synthetic export through the actual archive parser. They cover concatenated text, explicit and automatic contact links, URL actions, profile links and opaque callbacks. Profile IDs stored as text retain every digit. An imprecise numeric ID stays ineligible for automatic answers, as do streaming, malformed, conflicting and unsupported rich records. Other export block types and authenticated Telegram delivery remain open under QA04.

Bulleted and ordered list items, text and block quotes, and table cells now
preserve their question text and destinations as well. An earlier parser
produced the empty-import placeholder for these records. The regression
checks the exact URL inside each structure, refuses contradictory text and
block variants and rejects an old approval after a URL-only cell edit.
Run `node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js`
or use `RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --desktop-table`
for the table preview. Node and Deno each passed 19 focused checks including the
CLI and both Lino encodings. Chromium shows the earlier empty-import preview.
Chromium, WebKit and Playwright MCP show the corrected table preview with zero
sends. At 390 px the review fits and the exact URL is plain text. The independent
fixture returned a 404 for the favicon.

| Before                                                                                                                      | After                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![The table question is missing from preview](../../screenshots/issue-56-telegram-desktop-table-questions/before-phone.png) | ![The table question's exact URL requires review](../../screenshots/issue-56-telegram-desktop-table-questions/after-phone.png) |

[Structured export evidence](data/telegram-desktop-rich-blocks.tar.gz) · [File hashes](data/telegram-desktop-rich-blocks.tar.sha256.json).

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
deno test -A js/tests/question-telegram-rich-links.test.js js/tests/question-telegram-buttons.test.js js/tests/question-api-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --desktop-rich --screenshots
```

Four focused checks failed with the earlier parser and metadata reader. Node and Deno each passed 25 after the correction. Chromium and WebKit showed the exact target and required review. A separate Playwright MCP check found the same plain-text destination at 390 px, with zero sends, page exceptions or horizontal overflow. The fixture returned a 404 for the favicon. [Evidence](data/telegram-desktop-rich-questions.tar.gz) · [File hashes](data/telegram-desktop-rich-questions.tar.sha256.json).

The actual ZIP upload route also has a regression for the earlier empty question. Two upload checks pass in Node and Deno. They retain the destination in the shared store, keep malformed destinations ineligible and confirm temporary upload cleanup. [ZIP upload test](../../../js/tests/archive-upload.test.js).

| Before                                                                                                                                | After                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Earlier preview leaves out the imported rich question](../../screenshots/issue-56-telegram-desktop-rich-questions/before-phone.png) | ![Imported question reveals its destination and requires review](../../screenshots/issue-56-telegram-desktop-rich-questions/after-phone.png) |

## Review text and photo destinations inside covers

Approve `Do you have experience?` and preview a native Telegram message with
those words followed by a cover block containing `Can you send a portfolio?`.
The renderer could display both blocks, but the plain-text extractor skipped
the cover's child. The earlier preview marked the answer eligible for automatic
delivery. The extractor now includes the cover text. A saved native record
whose old text differs from its stored rich blocks stays ineligible until a
fresh provider read supplies the complete text.

Telegram Desktop saves a cover's child under `block`. A photo child can have
an exact URL, caption and credit even when the image file was skipped. The
importer now converts that structure to the native shape for question review.
The caption supplies the question and the photo URL requires review. Changing
only that URL invalidates the previously reviewed draft. An archive imported
before this change needs its original export again to recover fields omitted by
the old parser. [Telegram Desktop export format](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L1269-L1322)

Three assertions reproduce the omissions on `afadae93`. The correction passes
31 focused tests in each of Node, Deno and Bun, including the foreground CLI
and both Lino encodings. Chromium shows the earlier empty-import preview and
the corrected review with the exact URL. Independent Playwright verification
found the non-clickable URL and the review prompt at 390 px, with zero sends,
page exceptions or horizontal overflow. The fixture returned a favicon 404,
and Chromium reported an existing CSS deprecation. These checks use synthetic
records. Authenticated delivery and remaining rich block coverage are open
under QA04.

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --desktop-cover
```

| Before                                                                                                                    | After                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The imported cover produces no candidate](../../screenshots/issue-56-telegram-desktop-cover-questions/before-phone.png) | ![The cover caption and exact photo URL appear in the required review](../../screenshots/issue-56-telegram-desktop-cover-questions/after-phone.png) |

[Cover verification archive](data/telegram-rich-cover.tar.gz) · [File hashes](data/telegram-rich-cover.tar.sha256.json)

## Review links in imported media captions

Import a Telegram Desktop slideshow whose video caption asks
`Do you have experience?` and links to the assignment. The export can keep
the caption even when Telegram skips the file. On `7b196e28`, this export
produced the empty-import placeholder and Automation showed zero candidates.

The importer now preserves caption and credit text and exact destinations
in video, audio and file blocks, including those nested inside a collage or
slideshow. Archive paths and filenames are treated as file metadata. An
unsupported or ambiguous nested block makes the question ineligible.
Changing only a caption URL invalidates a reviewed draft. Reimport the
original export to recover fields omitted by the old parser. [Telegram Desktop media metadata](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L338-L405) · [Rich block serialization](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L1299-L1420)

Three regression checks failed before the correction. Node, Deno and Bun
each passed 34 focused checks after it, including CLI and both Lino encodings.
Chromium shows the change from zero candidates to one candidate requiring
review and records zero sends. Independent Playwright verified the exact URL
as plain text, the visible review requirement and no horizontal overflow
at 390 px. The fixture returned a favicon 404 and the browser reported an
existing CSS deprecation. These checks use synthetic exports.

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --desktop-media
```

| Before                                                                                                                               | After                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The slideshow caption produces no preview candidate](../../screenshots/issue-56-telegram-desktop-media-questions/before-phone.png) | ![The exact caption URL appears and the preview requires review](../../screenshots/issue-56-telegram-desktop-media-questions/after-phone.png) |

[Media verification archive](data/telegram-rich-media.tar.gz) · [File hashes](data/telegram-rich-media.tar.sha256.json)

## Keep the text and destination of channel and article cards

Preview an approved question followed by a native Telegram channel card
titled `Can you send a portfolio?`. On `e8455b1e` the planner skipped the
title and used only the original question. Related article titles,
descriptions and credits were also skipped. The shared extractor now includes
these fields. If a previously saved native record has older text, it requires
a fresh source read before the question can be planned.

The Telegram Desktop importer now maps channel and related article cards to
that same native shape. Article destinations keep their literal bytes.
A changed URL invalidates the previously reviewed answer. An invalid
address, username or extra unsupported destination makes the import
ineligible for automated answers. Reimport the original file to recover
previously omitted card fields. [Telegram Desktop card serialization](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L1015-L1105)

Five focused checks failed on the preceding revision. Node, Deno and Bun
each passed 38 after the fix, including CLI and both Lino encodings.
Chromium used the related article export and recorded zero sends before and
after. Independent Playwright at 390 px found the exact destination as plain
text, with review required and no page exceptions or horizontal overflow.
The fixture logged a favicon 404 and the existing CSS deprecation. These
checks use synthetic native records and exports.

```sh
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --desktop-article
```

The article preview screenshots are byte-identical to the matching media
preview screenshots, which use the same question and destination. [Before](../../screenshots/issue-56-telegram-desktop-media-questions/before-phone.png) · [After](../../screenshots/issue-56-telegram-desktop-media-questions/after-phone.png)

[Card verification archive](data/telegram-rich-article.tar.gz) · [File hashes](data/telegram-rich-article.tar.sha256.json)

## Review the destination of a map card

Preview an approved Telegram question with a native map card containing a
synthetic point. On `a13e5916`, Chat could render **Open map** while the
planner marked the answer `Approved and complete.` The map destination is
derived from the map fields. The planner previously checked text and authored
URLs, which left that derived destination out of the approval evidence.

The chat renderer and question planner now derive the same address. The
preview shows it as text and requires review. Changing the zoom invalidates
the previously reviewed draft. Native and imported maps with unverified
destination fields keep the question ineligible for automatic answers.
Telegram Desktop imports preserve captions, credits and derived destinations
for exports containing `map` or `input_map`. Reimport the source file to
recover its map card fields. [Telegram Desktop map fields](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L1460-L1475)

Four regression checks failed against the published parent. Node, Deno and
Bun each passed 40 focused checks after the change, including the CLI and both
Lino encodings. Chromium shows the change from an approved answer to one
requiring review. Independent Playwright on a 390 px viewport found the
exact text destination and recorded zero sends and zero external requests.
The browser reported an existing CSS deprecation. It recorded zero page
exceptions and no horizontal overflow in this fixture.

```sh
node --import ./experiments/issue-56/telegram-rich-map-before.mjs --test --test-name-pattern='native map|Desktop map|map fields' js/tests/question-telegram-rich-links.test.js
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js js/tests/instant-view.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --rich-map --screenshots
```

| Before                                                                                                                                                | After                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| ![The answer preview marks the draft approved and omits the map destination](../../screenshots/issue-56-telegram-rich-map-questions/before-phone.png) | ![The preview lists the exact map destination and requires review](../../screenshots/issue-56-telegram-rich-map-questions/after-phone.png) |

[Phone verification](../../screenshots/issue-56-telegram-rich-map-questions/mcp-phone.png) · [Map verification archive](data/telegram-rich-map.tar.gz) · [File hashes](data/telegram-rich-map.tar.sha256.json)

## Match each rich inline label once

Preview an approved answer to “Have you used #Python?” from a native Telegram
message or a Telegram Desktop JSON export. Chat renders the hashtag once.
On `d4b04abc`, the saved chat record repeated the hashtag and the planner
treated the question as an approximate match requiring review.

The shared text projection now reads the visible children of an inline node
once and keeps the separate action label. The answer preview finds the saved
exact match, and CLI previews show the review status for answers without links.
Profile labels also contribute their words once, with the original profile
destination held for review. A date formatted by Chat can have a different
visible value from its exported fallback text. These dates stay out of automatic
answers. Refresh native history or reimport the original archive to recover a
saved message whose projected body still contains the duplicated words.
[Telegram Desktop inline text fields](https://github.com/telegramdesktop/tdesktop/blob/d9e3a015e30b62e3af643e71d5198bc1c883a09a/Telegram/SourceFiles/export/output/export_output_json.cpp#L609-L631)

Four regression checks failed against the published parent. Node, Deno and
Bun each passed 44 focused checks after the change, including the CLI and
both Lino encodings. Chromium verifies the change from approximate to exact
on desktop and phone. Independent Playwright on a 390 px viewport found the
exact, approved match with no page exceptions or horizontal overflow. The
fixture used synthetic Telegram records and logged zero sends.

```sh
node --import ./experiments/issue-56/telegram-rich-inline-before.mjs --test --test-name-pattern='rich hashtags|rich profile|single-copy rich|localized dates' js/tests/question-telegram-rich-links.test.js
node --test --test-concurrency=1 js/tests/question-telegram-rich-links.test.js js/tests/instant-view.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/telegram-question-buttons-browser.mjs --rich-inline --screenshots
```

| Before                                                                                                                | After                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ![Approximate match with review required](../../screenshots/issue-56-telegram-rich-inline-questions/before-phone.png) | ![Exact match with the approved answer complete](../../screenshots/issue-56-telegram-rich-inline-questions/after-phone.png) |

[Phone verification](../../screenshots/issue-56-telegram-rich-inline-questions/mcp-phone.png) · [Inline verification archive](data/telegram-rich-inline.tar.gz) · [File hashes](data/telegram-rich-inline.tar.sha256.json)

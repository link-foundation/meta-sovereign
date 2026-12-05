# Offline recognition for image-only assignments

[QA24](reference-feature-inventory.md) includes image-only instruction sources.
The current reader verifies bounded text from HTML, Markdown, plain text, PDF
text layers and Word body text. An image without a text layer still needs a
transcription review before the draft can use it as instruction evidence.

The [bounded probe](../../../experiments/issue-56/assignment-image-ocr-feasibility.mjs)
uses the existing 316 × 616 synthetic [phone fixture](../../screenshots/issue-56-workplace-alias/phone.png).
It creates one OCR worker, refuses images above 512 KiB or one million pixels,
and checks for the exact `PostgreSQL (Postgres)` phrase. The fixture provides
known rendered text. The English model is loaded from a local 2.9 MiB compressed
file, cache writes are disabled, and only the recognition metrics are logged.
The dependencies live in an isolated development directory. [Tesseract.js 7.0.0](https://registry.npmjs.org/tesseract.js/7.0.0), [English model 1.0.0](https://registry.npmjs.org/@tesseract.js-data%2feng/1.0.0)

The local Node run found the phrase in 1.084 seconds. A read-only Docker
container with `--network=none`, the same pinned Node base used in the runner
experiment and a 192 MiB Node heap limit found it in 1.416 seconds. Both runs
reported 419 recognized characters and a Tesseract confidence value of 76.
The fixture exercises local PNG recognition only. The sample and confidence
value leave the accuracy of other words, languages, page layouts, scanned PDFs
and embedded Word images unverified.

## Recognition in Forms and CLI

Forms offers English and Russian text recognition after it displays the captured image.
The recognition request rereads the selected source graph and matches the
image fingerprint before opening a worker. PNG, JPEG, still WebP and still GIF
use their exact preview bytes. A supported scanned PDF uses its captured PNG
page. Both hashes remain in its review evidence. The local model runs one
worker at a time with a 512 KiB preview limit, one million pixel ceiling and a
15-second recognition deadline. It uses bundled language data with the file
cache disabled.

The suggestion stays beside the editable transcription. Copying is enabled
when the review field is empty. Optional recognition refusals leave manual
entry available. The reviewed text, requested URL and fingerprint go through
the same draft validation as manually transcribed images. The CLI exposes the
same operation with `--inspect-source` and `--recognize=<image-fingerprint>`.
Use `--recognition-language=rus` for Russian. English is the default for
existing API and CLI callers. Forms records the selected recognition language
along with the image fingerprint.

The parent browser bundle failed the new recognition control assertion. The
updated Chromium PNG and WebKit scanned PDF scenarios recognised the expected
phrase, preserved an existing transcription, copied into the emptied field on
request and drafted from the corrected text. Each scenario closed five source
reads and created one private draft with zero employer submissions or GitHub
writes. Playwright MCP repeated the PNG path at 390 px with one page and three
source sessions closed. The fixture logged two favicon 404s and the flow had
zero page exceptions.

The production Sources route and CLI returned identical suggestions in text
and binary Lino on Node. The production worker recognized all four still-image
formats on Bun and Deno. Deno ran without network permission. Oversized input
and concurrent work refused, and stopping an active recognition made the
worker available for the next request. These first checks used synthetic English
text.

The [verification bundle](data/assignment-image-recognition.tar.gz) and
[manifest](data/assignment-image-recognition.tar.sha256.json) include the parent
failure, focused before and after results, and the 390 px captures for a linked
[PNG](../../screenshots/issue-56-assignment-image-ocr-suggestion.png) and
[PDF scan](../../screenshots/issue-56-assignment-scan-ocr-suggestion.png).

[Manual review](../../screenshots/issue-56-assignment-image-review.png),
[PNG suggestion](../../screenshots/issue-56-assignment-image-ocr-suggestion.png),
[PDF suggestion](../../screenshots/issue-56-assignment-scan-ocr-suggestion.png),
[focused evidence archive](data/assignment-image-recognition.tar.gz).

## Review a linked Russian image

The previous Forms bundle offered only English for a captured PNG containing
`Проверьте складские запасы.`. The previous Sources route returned `eng` when
the request selected `rus`. The new control selects the language explicitly
and accepts a suggestion only when its language and fingerprint match the
request. Russian recognition uses the pinned [local Russian model 1.0.0](https://registry.npmjs.org/@tesseract.js-data%2frus/1.0.0).

On an owned form, inspect the linked Russian image, select **Russian** under
**Text language**, then choose **Suggest transcription**. Check the suggestion
against the captured image and use **Copy suggestion for review** to place it
in the empty transcription field, or enter your own text.

Chromium and WebKit each recognized the exact fixture text, preserved existing
owner text, refused changed image bytes and produced one private draft after
owner review. Each run closed five source sessions and recorded zero form
submissions. The phone-width Playwright check independently verified explicit
copy and closure of the form and two source sessions with zero external writes.
The Sources route and remote CLI returned the matching Russian text in both
Lino encodings on Node. The offline Bun and Deno worker checks read the same
PNG and verified cancellation, recovery and limits with the existing fixtures.
The staged desktop dependency test checks that the Russian model is included.
Authenticated provider review and native desktop notification acceptance
remain open under QA24.

[Before](../../screenshots/issue-56-assignment-russian-image-ocr-before.png),
[after](../../screenshots/issue-56-assignment-russian-image-ocr-suggestion.png),
[verification archive](data/assignment-image-recognition-ru.tar.gz),
[manifest](data/assignment-image-recognition-ru.tar.sha256.json).

## Reproduction

```sh
npm install --prefix /tmp/issue56-ocr --ignore-scripts --no-audit --no-fund --save-exact tesseract.js@7.0.0 @tesseract.js-data/eng@1.0.0
node --max-old-space-size=192 experiments/issue-56/assignment-image-ocr-feasibility.mjs /tmp/issue56-ocr docs/screenshots/issue-56-workplace-alias/phone.png
```

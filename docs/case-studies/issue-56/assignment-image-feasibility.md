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

A recognition result needs owner review and correction bound to the exact
captured bytes before it can qualify as assignment evidence. The review should
reuse the existing source-selection workflow and retain the resolved URL and
image hash. QA24 remains open.

## Reproduction

```sh
npm install --prefix /tmp/issue56-ocr --ignore-scripts --no-audit --no-fund --save-exact tesseract.js@7.0.0 @tesseract.js-data/eng@1.0.0
node --max-old-space-size=192 experiments/issue-56/assignment-image-ocr-feasibility.mjs /tmp/issue56-ocr docs/screenshots/issue-56-workplace-alias/phone.png
```

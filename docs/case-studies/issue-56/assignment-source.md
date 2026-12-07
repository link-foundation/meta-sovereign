# Linked assignment instructions

[PR 57](https://github.com/link-foundation/meta-sovereign/pull/57) extends the reviewed publisher with explicitly selected instruction URLs. The parent ignored linked instructions, their six-word overlap and invalid source URLs; written tasks also lacked the reference's specific **Deliverable and stack** heading. Four focused regressions fail on parent `9feb1d62`; the reusable [reproducer](../../../experiments/issue-56/assignment-source-before.py) restores the working files afterward.

The shared CLI/Lino/UI service reads a selected HTML/plain-text source through an owned `assignments` policy browser in its separate `assignment-source` slot. It requires a positive commander navigation receipt, checks main-frame HTTP responses and records original/resolved URLs, title, timestamp and a fingerprint. Visible document text is private in the saved draft. The model receives it as untrusted data alongside the form instructions. Employer and overlap checks cover both sources before preview and publication. Changed saved source evidence refuses restore/publication. Restoring and publishing the frozen draft cause no source reread.

HTML extraction excludes native fields, ARIA editors, editable content and hidden text. Login or challenge pages, HTTP failures, canvases, embedded content and incomplete or oversized reads refuse before a model call. HTML bounds are 30,000 characters, 2,500 text nodes and 10,000 visited nodes. The owned browser read has a sixty-second deadline. Shutdown drains late launches and closes the owned browser. Automatic recursive document discovery and additional document formats remain unfinished.

The existing repository/issue recovery and whole-form hold remain intact. Written tasks now retain both **Deliverable and stack** and a final **Stack** section. The four-language UI includes the source URL, visible provenance and restoration of the same URL. See the [user/CLI/API guide](../../ASSIGNMENT-PUBLICATION.md).

Verification uses a finite synthetic task and model/GitHub fixtures:

- 58 focused Node checks and 53 Deno checks cover publisher/source/vacancy/CLI/Lino/UI validation and private Git diagnostics. Four parent regressions fail first. Five Node cases use tiny owned Git repositories/processes; they do not run a source build.
- Production Chromium checks the existing assignment hold, ten actual DOM cases and the publishing flow at desktop/phone sizes. A real HTTP redirect resolves to visible instructions; poison field getters remain unread, the length requirement reaches the reviewed document, and reload/recovery confirms one repository/issue with one source read and zero form submissions.
- Independent Playwright MCP captures before, source input and source evidence at desktop/phone sizes. Preview and restore use one source read/model call, perform no GitHub mutations, preserve owner input and close both review/source ownership. All page errors are empty.
- Scoped ESLint, formatting and secret checks pass. Duplication is 6.48%, below the unchanged 6.5% threshold. Full runtime/browser matrices run in hosted CI.

Before and after (phone):

![Before: no instruction URL](../../screenshots/issue-56-assignment-source-mcp-before-mobile.png)

![After: explicit instruction URL](../../screenshots/issue-56-assignment-source-mcp-input-mobile.png)

![Reviewed source and written deliverable](../../screenshots/issue-56-assignment-source-mcp-review-desktop.png)

The [archive](data/assignment-source.tar.gz) and SHA-256 manifest preserve source snapshots, four failing-before assertions, focused outputs and browser/MCP evidence. This unit does not complete assignment implementation, full handoff/notifications, live authenticated provider/model execution, or any other unchecked requirement. PR 57 remains draft and unmerged.

## Linked Markdown instructions

The same reader accepts inline `text/markdown` documents. To reproduce the original failure, open a Forms review with a task link whose HTTP redirect ends at a Markdown document, choose that link and request a draft. The Chromium fixture returns `assignment-source-unreadable` on `d48ef4e2` even though the browser displays the source. The revised reader freezes the literal Markdown, requested and resolved URLs, and capture time. Links and HTML examples stay literal, and no example URLs are requested.

The browser regression runs in the normal assignment group. Focused Chromium and WebKit runs verify one successful owned read and one model call, then a challenge refusal with no further model call. Forms retains the entered URL and displays the unreadable status instead of an unknown publication outcome. Source and review browsers close with the form untouched. The API regression first fails on `d48ef4e2`, then passes as part of 27 focused checks in Node and 27 in Deno. [Browser regression](../../../js/tests/helpers/e2e-assignment-publication.mjs) · [Browser API regression](../../../js/tests/assignment-source.test.js)

Independent Playwright MCP verifies source selection, draft-only requests, the resolved link and phone layout. The document-type probe confirms visible plain text and records the PDF viewer behavior that led to the later PDF reader. [Document-type probe](../../../experiments/issue-56/assignment-document-types.mjs) · [Evidence archive](data/assignment-linked-markdown.tar.gz)

![Before, Markdown source refused](../../screenshots/issue-56-assignment-source-linked-markdown-refused-mobile.png)

![After, the draft shows the resolved Markdown source](../../screenshots/issue-56-assignment-source-linked-markdown-accepted-mobile.png)

## Linked PDF text

To reproduce on parent `1b31e592`, open the fixture's linked assignment, select the instruction link and request a draft. The redirected attachment returns HTTP 200 but the former reader refuses it with `assignment-source-unavailable`. Chromium's inline viewer and WebKit's native download expose response metadata without the original bytes through Playwright's navigation body. A WebKit trace also records `goto` rejecting between the redirect and the final response and download events. [Parent regression](../../../experiments/issue-56/assignment-pdf-parent.mjs) · [Response probe](../../../experiments/issue-56/assignment-pdf-response.mjs)

The reader accepts a positive main-frame PDF response or the browser's exact download URL after the owned navigation reports a download. It cancels the native download and fetches the resolved URL inside an inert page in the same browser context. The authenticated fetch requires HTTP 200, exact URL and PDF MIME, refuses a fresh redirect or partial response and caps the decoded bytes at 2 MiB. The parser worker uses `pdfjs-serverless@2.1.1`, whose bundled PDF.js reports `6.5.438`. It reads at most 20 pages, 5,000 text items and 30,000 characters with a ten-second parser budget. Receipt creation requires text from every page. Saved evidence binds the resolved link, PDF text scope and fingerprint. [PDF.js release](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438) · [Playwright download events](https://playwright.dev/docs/api/class-download)

The production Chromium and WebKit scenarios select a cookie-protected attachment through a real redirect, read both pages and close the owned source profile. The model receives the exact two paragraphs once. A second explicit request with a textless page shows the localized refusal and preserves its URL, with zero further model calls and zero form submissions. The browser byte probe also verifies inline content, blocked access, streamed and advertised size limits, partial responses and redirect refusal.

The parent fails all four PDF regressions. The corrected reader passes 32 focused checks each in Node and Deno, plus four PDF checks in Bun. The independent Playwright MCP session confirms one private draft, the resolved source link and no overflow at 390 pixels. Both fixtures close, and their counters show zero external writes and submissions. [Regression tests](../../../js/tests/assignment-pdf.test.js) · [Source and test evidence](data/assignment-linked-pdf.tar.gz) · [File hashes](data/assignment-linked-pdf.tar.sha256.json)

![Before, Forms cannot open the PDF attachment](../../screenshots/issue-56-assignment-source-linked-pdf-refused-mobile.png)

![After, the draft shows the resolved PDF text source](../../screenshots/issue-56-assignment-source-linked-pdf-accepted-mobile.png)

Other non-text formats, complete notification delivery and authenticated provider verification remain required for QA24.

## Linked text attachments

Open the fixture's linked Markdown assignment, select the instruction link and request a draft. The link redirects to a cookie-protected UTF-8 attachment. Chromium on `0e12c4e1` returned `assignment-source-unavailable` after the browser initiated the download. WebKit displayed the same response and initially treated it as ordinary page text. The reader now captures attachment provenance from the owned download event or a successful main-frame response with attachment headers.

The reader fetches the exact observed URL through the same browser context. It requires HTTP 200 without a fresh redirect or range response. Plain text and Markdown inputs must be valid UTF-8 and fit both the 96 KiB byte limit and the 30,000-character document limit. The saved draft retains the original and resolved URLs and a fingerprint. The source text stays private, Markdown examples stay literal, and the owned browser closes without retaining a download. [Attachment source test](../../../js/tests/assignment-pdf.test.js) · [Both Lino encodings and draft recovery](../../../js/tests/assignment-standalone.test.js)

The focused Chromium and WebKit scenario uses `RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_ATTACHMENT_ONLY=1 node js/tests/e2e-forms-reader-browser.mjs`. Both verify one source read and one model call, the resolved link, rejection of malformed UTF-8, browser cleanup and zero form submissions. The existing Chromium PDF scenario passes separately. Independent Playwright MCP verifies draft creation and refusal at phone width, with no external writes. It uses only isolated fixture credentials and documents. The console records a favicon 404, a transient cache-write error and the expected 400 for malformed UTF-8. [Browser regression](../../../js/tests/helpers/e2e-assignment-publication.mjs)

![Before, Forms cannot read the linked Markdown attachment](../../screenshots/issue-56-assignment-source-linked-attachment-refused-mobile.png)

![After, the private draft shows the resolved attachment](../../screenshots/issue-56-assignment-source-linked-attachment-accepted-mobile.png)

## Linked Word documents

Open the Forms fixture with a linked Word assignment, choose the visible instruction link and request a draft. Chromium on `b3a1ffeb` refused the linked file even after the cookie-protected redirect succeeded. The attachment reader recognized PDFs and text, so it could not extract Word body text. The focused regression reproduces the same refusal.

The shared reader verifies the exact owned download and reads the main WordprocessingML body from a bounded ZIP. It preserves paragraphs, line breaks, tabs and table text. The package relationship, media type, CRC and XML must agree. Drawings, fields, hidden text and other unsupported body elements cause the whole read to be refused. The compressed download is limited to 2 MiB and the main XML to 256 KiB. No embedded document parts or linked targets are opened. The private draft binds the original URL, resolved URL, text scope and fingerprint. [WordprocessingML document structure](https://learn.microsoft.com/en-us/office/open-xml/word/structure-of-a-wordprocessingml-document)

The focused reader and standalone routes pass 49 checks each in Node and Deno. They cover exact extracted text, malformed or oversized Word packages, and saved draft restoration over both Lino encodings. Chromium, WebKit and independent Playwright MCP verify one model call with the exact body text, then refuse an image-only document before another model call. Both owned browsers close, and the fixture records zero submissions. Recursive discovery, additional document formats, notification delivery and authenticated QA24 coverage remain open. [Regression](../../../js/tests/assignment-pdf.test.js) · [Evidence archive](data/assignment-docx.tar.gz) · [File hashes](data/assignment-docx.tar.sha256.json)

![Before, Forms refused the readable Word assignment](../../screenshots/issue-56-assignment-source-linked-docx-refused-mobile.png)

![After, the draft shows the resolved Word document](../../screenshots/issue-56-assignment-source-linked-docx-accepted-mobile.png)

[Desktop before](../../screenshots/issue-56-assignment-source-linked-docx-refused-desktop.png) · [Desktop after](../../screenshots/issue-56-assignment-source-linked-docx-accepted-desktop.png)

### Review a Word document with authored instruction links

Open the Forms fixture with the linked Word instructions and choose **Inspect instruction links**. The parent revision `1fb5904d` refused the file because the body parser did not accept Word hyperlinks. The same fixture now lists the authored instruction destination. The source remains unopened until the owner selects it, and the draft records both the resolved Word document and the selected destination.

The shared reader verifies the relationship namespace and retains the visible link text. It permits external HTTP and HTTPS links without credentials from the main body, with the same limits and instruction-label rules as the existing source reader. A broken or duplicate relationship, unsafe URL or incomplete body stops the read. Changing the authored instruction destination invalidates a prepared selection. Linked embedded objects, internal bookmarks and Word fields remain outside the supported subset.

Run `RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_DOCX_LINKS_ONLY=1 node js/tests/e2e-forms-reader-browser.mjs`. Chromium and WebKit verify one model call only after the explicit selection, closed source browsers and zero fixture submissions or GitHub writes. Independent Playwright MCP verifies both exact URLs in the draft at 390 pixels. The three focused Word tests pass in Node, Bun and Deno. [Browser regression](../../../js/tests/helpers/e2e-assignment-publication.mjs) · [Service regression](../../../js/tests/assignment-pdf.test.js) · [Run evidence](data/assignment-word-links.tar.gz) · [File hashes](data/assignment-word-links.tar.sha256.json)

![Before, Forms refused a readable Word document with a hyperlink](../../screenshots/issue-56-assignment-source-linked-docx-links-before-mobile.png)

![After, the private draft lists the Word document and the owner-selected instructions](../../screenshots/issue-56-assignment-source-linked-docx-links-draft-mobile.png)

[Phone source selection](../../screenshots/issue-56-assignment-source-linked-docx-links-review-mobile.png) · [Desktop before](../../screenshots/issue-56-assignment-source-linked-docx-links-before-desktop.png) · [Desktop source selection](../../screenshots/issue-56-assignment-source-linked-docx-links-review-desktop.png) · [Desktop draft](../../screenshots/issue-56-assignment-source-linked-docx-links-draft-desktop.png)

## Review additional instruction links

Open the linked Forms fixture on the published parent `1350f87f` and choose its main instruction document. Drafting reads the main document and shows its source receipt. The visible appendix and its audit schedule are missing from the draft, and there is no control to select them. The original source-graph tests fail on the parent. The browser comparison uses the unchanged parent web bundle and the same isolated fixture.

Forms now offers **Inspect instruction links** after selecting a document URL. Each visible instruction link shows its destination. Select the appendix, then its audit schedule, to include both. The private draft contains each selected source and its fingerprint. The review shows the approved documents with their resolved URLs and can restore the same draft without reopening the sources or calling the model again.

The same read-only action is available on an owned CLI session. Its receipt gives the resolved parent URL and available destinations. Use the resolved parent in each `from` entry. The selections must be ordered from the root toward the last chosen document.

```bash
meta-sovereign test-assignment --inspect-source=https://instructions.example.test/main
meta-sovereign test-assignment --inspect-source=https://instructions.example.test/main \
  --source-links='((from "https://instructions.example.test/main" url "https://instructions.example.test/appendix"))'
meta-sovereign test-assignment owner/task --dry-run \
  --source=https://instructions.example.test/main \
  --source-links='((from "https://instructions.example.test/main" url "https://instructions.example.test/appendix"))'
```

The service permits up to six additional documents and eight discovered links per document, with a combined 30,000-character limit. Each additional URL must appear among the instruction links in its already selected parent. Repeated URLs, redirect cycles, changed link provenance and incomplete reads stop before the model or GitHub. Supported discovery uses visible HTML instruction anchors, ordinary inline or reference links in verified Markdown, and external hyperlinks in supported Word body text. Examples in code and hidden HTML are excluded. PDF text remains available as a selected source.

The focused Chromium and WebKit scenarios use the production web bundle and isolated source browsers. They record the exact main document, appendix and audit schedule reads over the inspection and draft calls, then close the form and source browsers with zero submissions or GitHub writes. The visible unselected example and hidden link receive zero visits. Independent Playwright MCP verifies all five HTTP receipts at 390 pixels and restores all three sources after reopening the form. It records no page errors, one transient browser cache error and a missing favicon. Both reviews and all nine document sessions close after one model call. The focused service cases cover redirect cycles, combined overflow, changed private text, local and remote CLI inspection, both Lino encodings and restoration. [Browser regression](../../../js/tests/helpers/e2e-assignment-publication.mjs) · [Service regressions](../../../js/tests/assignment-source.test.js) · [CLI and Lino regressions](../../../js/tests/assignment-standalone.test.js) · [Run evidence](data/assignment-source-graph.tar.gz) · [Evidence checksums](data/assignment-source-graph.tar.sha256.json)

![Before, the draft only shows the main instruction document](../../screenshots/issue-56-assignment-source-graph-before-mobile.png)

![During review, the owner can inspect a visible instruction link](../../screenshots/issue-56-assignment-source-graph-inspected-mobile.png)

![After, the private draft lists all three selected documents](../../screenshots/issue-56-assignment-source-graph-after-mobile.png)

[Desktop before](../../screenshots/issue-56-assignment-source-graph-before-desktop.png) · [Desktop after](../../screenshots/issue-56-assignment-source-graph-after-desktop.png)

QA24 still requires authenticated provider acceptance, the remaining image-only formats and native notification verification on the remaining desktop platforms.

## Review a linked image

On `ff58a125`, open the linked image fixture, plan the form, select the cookie-protected instruction link and request a draft. The redirect succeeds, but Forms reports `assignment-source-unreadable` and the model stays idle. The direct-source regression reproduces the refusal on the same parent. The browser comparison uses the same isolated form, source and model fixtures.

Select **Inspect instruction links** to open the captured static PNG preview. The reader fetches the exact observed URL through its owned browser context. The SHA-256 hash and dimensions bind the preview to the requested and resolved URLs. Inspection does not read other links or run the model. Transcribe the image to enable drafting. A new draft checks the current capture against the reviewed fingerprint. Changed bytes or a changed redirect require renewed review. The private draft retains the text and provenance for restoration and publication checks. The captured image is returned only during inspection.

The focused Chromium and WebKit checks verify two refusals before model use, four closed source reads, one model call with the exact transcribed instructions and zero submissions. Independent Playwright MCP verifies the disabled draft control, resolved link and no overflow at 390 pixels. Its fixtures report one model call, closed browsers and zero external writes. It recorded favicon 404s and a browser cache-write error during reload, with no page exceptions. Node, Deno and Bun each pass 31 focused cases covering the reader, preview verification, saved evidence, both Lino encodings and a private CLI transcription file alongside existing text and PDF regressions.

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_IMAGE_ONLY=1 E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

![Before, the linked PNG produces an unreadable-instructions refusal](../../screenshots/issue-56-assignment-image-before.png)

![The captured PNG and its transcription field](../../screenshots/issue-56-assignment-image-review.png)

![After, the private draft shows the reviewed image source](../../screenshots/issue-56-assignment-image-after.png)

Automatic recognition, additional image formats, general scanned PDFs and drawings in Word remain open. The [offline OCR trial](assignment-image-feasibility.md) records feasibility on a synthetic fixture. [CLI and Lino guide](../../ASSIGNMENT-PUBLICATION.md) · [Browser regression](../../../js/tests/helpers/e2e-assignment-image.mjs) · [Tests and source snapshot](data/assignment-image-review.tar.gz) · [File hashes](data/assignment-image-review.tar.sha256.json)

### Review a linked JPEG

At `f0341eed`, plan the form in the isolated linked-photo fixture and select the cookie-protected JPEG instruction link. Drafting reports `assignment-source-unreadable` after the redirect. With JPEG review, choose **Inspect instruction links** and transcribe the captured photo. The private draft keeps the same hash and redirect evidence as the PNG workflow. A later change to the JPEG header invalidates the transcription even if the image still looks the same.

The reader checks the actual format, single frame, byte count and dimensions before returning a preview. It refuses truncated files, empty scans, multi-picture and concatenated JPEGs. The browser decodes the captured preview before the transcription field becomes available. A JPEG whose orientation swaps its displayed width and height can still match the captured dimensions.

The exact-parent unit regression failed with `assignment-source-unreadable`. The corrected Node, Deno and Bun runs each passed 33 focused cases. The JPEG browser regression runs with the existing source-graph group in both hosted browser lanes. Local Chromium and WebKit each recorded two refusals, one model call, four closed source reads and zero submissions. Independent Playwright MCP verified the disabled draft control and the resolved JPEG link at 390 pixels, with no page exceptions or external writes. It recorded two favicon 404s. The local progressive-JPEG probe verified the decoded frame dimensions from a separate encoding of the fixture.

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_PHOTO_ONLY=1 E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

![Before, the linked JPEG produces an unreadable-instructions refusal](../../screenshots/issue-56-assignment-photo-before.png)

![The captured JPEG and its transcription field](../../screenshots/issue-56-assignment-photo-review.png)

![After, the private draft shows the reviewed JPEG source](../../screenshots/issue-56-assignment-photo-after.png)

[Tests and source snapshot](data/assignment-photo-review.tar.gz) · [File hashes](data/assignment-photo-review.tar.sha256.json)

### Review a linked WebP

At `86f24309`, select the instruction link in the linked-WebP fixture and request a draft. The cookie-protected file redirects successfully, then Forms refuses it as unreadable. The focused reader regression also fails when the fixture supplies the same bytes through CLI and Lino.

Select **Inspect instruction links** to load the captured image and transcribe the instructions. The reader accepts a single lossy or lossless frame in a bounded RIFF container and compares the frame dimensions with the extended canvas when present. Animated, duplicated, truncated, oversized and mislabeled input refuses before review. Forms waits for the image to decode before enabling transcription. The private draft retains the exact capture hash, requested URL, final URL and owner text. Replacing the WebP at the same address invalidates the transcription. [WebP container format](https://www.rfc-editor.org/rfc/rfc9649.html) · [VP8 frame header](https://www.rfc-editor.org/rfc/rfc6386.html#section-9)

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_WEBP_ONLY=1 E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

![Before, the linked WebP produces an unreadable-instructions refusal](../../screenshots/issue-56-assignment-webp-before.png)

![The captured WebP and its transcription field](../../screenshots/issue-56-assignment-webp-review.png)

![After, the private draft lists the reviewed WebP](../../screenshots/issue-56-assignment-webp-after.png)

Node, Deno and Bun each pass 39 focused cases, including CLI transcription and restoration through both Lino encodings. Chromium and WebKit pass the linked JPEG, scanned PDF and WebP group. Each WebP run records two refusals, one model call, four closed source reads and zero submissions. Independent Playwright MCP verifies the exact resolved link and disabled draft control at 390 pixels, with no overflow or page exceptions. Its console reports two missing favicons and one bundle cache-write error during navigation. The fixture closes both source sessions and records one model call and zero external writes. QA24 still requires authenticated provider acceptance, additional image and scan coverage, recognition and native notification verification. [Regression](../../../js/tests/assignment-image-source.test.js) · [Evidence archive](data/assignment-webp-review.tar.gz) · [File hashes](data/assignment-webp-review.tar.sha256.json)

### Review a linked still GIF

At `b5635a31`, the owned browser follows the GIF fixture's redirect and
receives the image, then Forms refuses the instructions as unreadable. The
same bytes fail image inspection and CLI transcription. The fixture derives
the 420 × 190 GIF from the existing PNG using Pillow 11.3.0.

The reader checks the GIF87a or GIF89a header, logical screen, color tables,
image bounds, data blocks and trailer. A review requires one image. A second
image, unknown extension, malformed block or frame outside the logical screen
leaves the source unreadable. Existing byte and canvas limits apply. Forms
enables transcription after the captured image loads with its expected
dimensions. [GIF89a specification, sections 17–24 and 27](https://www.w3.org/Graphics/GIF/spec-gif89a.txt).

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_GIF_ONLY=1 E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
node --test --test-name-pattern=GIF js/tests/assignment-image-source.test.js
```

Chromium and WebKit each verify two refusals, one model call, four closed
source sessions and zero form submissions. Adding a GIF comment changes the
source fingerprint and invalidates the previously reviewed text even though
the rendered picture stays identical. Restoring the captured bytes allows
one draft with the exact owner transcription and the resolved image URL.
Node and Bun each pass 23 focused image and PDF-reader checks. Deno passes all
12 focused image and private transcription checks. The regression exercises
CLI and both Lino encodings. Independent Playwright MCP verifies native decoding
at 420 × 190 pixels, the disabled draft control before transcription and zero
horizontal overflow at 390 pixels. Its fixture closes both source sessions and
records one model call, zero form submissions and zero external writes. QA24
still requires broader scan coverage, recognition, native notifications and
authenticated provider acceptance. [Test evidence and source snapshot](data/assignment-gif-review.tar.gz) · [File hashes](data/assignment-gif-review.tar.sha256.json)

![Earlier Forms refusal for the linked GIF](../../screenshots/issue-56-assignment-gif-before.png)

![Still GIF preview and transcription field](../../screenshots/issue-56-assignment-gif-review.png)

![Private draft with the exact reviewed GIF source](../../screenshots/issue-56-assignment-gif-after.png)

### Review a linked single-page PDF scan

At `cf61447b`, select the instruction link in the linked-scan fixture and request a draft. The cookie-protected PDF redirects successfully and Forms reports that the instructions could not be read. The focused reader regression reproduces the refusal. The bounded PDF.js probe shows zero text items and one RGB image that covers the complete 420 × 190 page.

Select **Inspect instruction links** and transcribe the captured page. PDF.js accepts the scan path only for a single page with an unrotated, full-page RGB image and no annotations, forms, scripts or additional drawing operations. The isolated worker limits the scan to one million pixels. The original PDF is bounded to 2 MiB and the generated PNG preview to 512 KiB. Ordinary selectable-text PDFs keep their existing text-layer path.

The review fingerprint covers the complete PDF hash, the preview hash, the requested URL and the resolved URL. The browser regression appends a harmless comment to the original PDF while leaving the rendered pixels unchanged. The earlier transcription then refuses without a model call. Restoring the original file allows one draft with the exact owner text. The private draft keeps both hashes and the transcription without retaining the preview bytes.

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_SCAN_ONLY=1 E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

![Before, the scanned PDF produces an unreadable-instructions refusal](../../screenshots/issue-56-assignment-scan-before.png)

![The captured PDF page and its transcription field](../../screenshots/issue-56-assignment-scan-review.png)

![After, the private draft lists the reviewed PDF scan](../../screenshots/issue-56-assignment-scan-after.png)

Node, Deno and Bun each pass 44 focused checks covering the original reader, scan refusal and provenance, private CLI transcription, both Lino encodings and restoration. The Chromium and WebKit visual-instructions group records two refusals, one model call, four closed source reads and zero submissions per scenario. Independent Playwright MCP verifies the disabled draft control, resolved PDF and zero horizontal overflow at 390 pixels. It reports no page exceptions, a cache-write error during reload and a missing favicon. The fixture records two closed source sessions, one model call and zero external writes. QA24 still requires more scanned formats, automatic recognition, native notification verification and authenticated provider acceptance. [CLI guide](../../ASSIGNMENT-PUBLICATION.md) · [Regression](../../../js/tests/helpers/e2e-assignment-image.mjs) · [Tests and source snapshot](data/assignment-scan-review.tar.gz) · [File hashes](data/assignment-scan-review.tar.sha256.json)

### Review a linked multi-page PDF scan

The two-page fixture uses distinct warehouse instructions on the first page
and a retention instruction on the second. At `f8a430ad`, the shared reader
refuses the whole attachment and Forms displays an unreadable-instructions
error. After the change, **Inspect instruction links** displays both pages in
document order and keeps Draft disabled until the owner transcribes the
instructions or copies and reviews the local recognition suggestion.

Each scan page must contain one unrotated RGB image that covers the complete
page. Every page must pass before the worker produces a preview. The stacked
PNG retains all page pixels with white padding for narrower pages. It keeps
the existing bounds of 20 PDF pages, a 2 MiB download, one million preview
pixels and 512 KiB for the compressed preview. Mixed scan/text documents,
extra PDF drawing operations, forms, annotations and larger previews still
refuse before a draft can use their instructions.

The focused reader compares every row against the two single-page previews
and verifies the original PDF hash. Node, Deno and Bun each pass 27 checks.
The worker also skips the optional message-port close on Deno, where the parent
already terminates the worker after receiving the result. Chromium, WebKit
and Playwright at 390 pixels verify that recognition reads both pages. The
native browser regression changes the PDF bytes without changing the rendered
pixels, then verifies that the old transcription cannot be used. The phone
fixture closes its form and all three source sessions after one reviewed draft,
with zero submissions or GitHub writes.

```sh
node --test --test-concurrency=1 js/tests/assignment-pdf.test.js js/tests/assignment-image-source.test.js
RUN_BROWSER_E2E=1 FORMS_GROUP=forms-assignment-scan E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

| Before                                                                                          | After                                                                                                           |
| ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| ![Forms refuses the two-page scan](../../screenshots/issue-56-assignment-scan-pages-before.png) | ![Forms displays the scan and transcription field](../../screenshots/issue-56-assignment-scan-pages-review.png) |

[Reviewed private draft](../../screenshots/issue-56-assignment-scan-pages-after.png) ·
[Evidence archive](data/assignment-multi-scan.tar.gz) ·
[File hashes](data/assignment-multi-scan.tar.sha256.json).

QA24 remains open for other scanned layouts, authenticated provider use and native desktop notification verification.

### Review a Word document with one embedded picture

In the fixture, the assignment links to an authenticated DOCX download. The
previous reader returned an unreadable-instructions error when the document
held one picture and no body text. The regression recreates the download and
the browser screenshot shows the refusal before the change.

Choose **Inspect instruction links** to see a single inline PNG or JPEG.
Forms leaves the draft action disabled until the owner supplies the
transcription. The DOCX can be up to 2 MiB and the picture up to 512 KiB.
The reader checks the package relationship, media type and image bytes.
Pictures that are linked, floating, hidden, cropped or transformed, and
documents with other body content, still require a readable alternative.
The test fixture uses the inline structure from the
[Open XML SDK picture example](https://learn.microsoft.com/en-us/office/open-xml/word/how-to-insert-a-picture-into-a-word-processing-document).

The fingerprint includes the DOCX and image hashes and both URLs. Changing
only the drawing name invalidates the transcription. Restoring the original
document allows the draft to use the exact text. The persisted receipt keeps
both hashes and the transcription without saving the preview bytes. The browser
fixture records one model call, four closed source sessions, zero employer
submissions and zero GitHub writes. Textual DOCX instruction and hyperlink
checks still pass. The focused service, CLI and Lino checks passed on Node,
Deno and Bun. Chromium and WebKit passed the browser regression. A separate
Playwright session at 390 pixels verified the Word-specific field label, the
preview dimensions, the held draft action and the final source link.

```sh
node --test --test-concurrency=1 js/tests/assignment-pdf.test.js js/tests/assignment-image-source.test.js
RUN_BROWSER_E2E=1 FORMS_GROUP=forms-assignment-word-image E2E_BROWSER=chromium node js/tests/e2e-forms-reader-browser.mjs
```

| Before                                                                                                     | After                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| ![Forms refuses the image-only Word document](../../screenshots/issue-56-assignment-word-image-before.png) | ![Forms displays the embedded picture and the transcription field](../../screenshots/issue-56-assignment-word-image-review.png) |

[Private draft with the reviewed Word source](../../screenshots/issue-56-assignment-word-image-after.png).

### Show confirmed closure during a slow refresh

The earlier hosted macOS WebKit visual-instructions group timed out while closing the scan review. The captured view still shows the open slot and disabled controls. The web client received the Close response and awaited a second request for the session list before updating the view. A routed fixture holds that list request after a real `closed` response. On parent `4194ac2c`, the open card remains and the focused regression times out. [Hosted WebKit job, `FAIL` in `forms-assignment-visual-instructions`](https://github.com/link-foundation/meta-sovereign/actions/runs/47259475540/job/144797546277).

After the acknowledged close, the view removes the selected session and enables **Open for review** while the existing list refresh runs in the background. The same browser test still requires actual disposal of the owned review browser and zero form submissions. The existing session test verifies that a refused Close keeps the owner’s card and form report, then closes two separate slots without closing the second slot early.

Chromium and WebKit pass the focused regression, with four drained source reads and zero submissions each. Independent Playwright MCP holds the refresh at phone width, confirms two successful Open and two successful Close responses, and leaves only the second slot active until its separate close. Both fixture windows drain without external writes or submissions. [Logs and source snapshot](data/assignment-scan-close.tar.gz) · [File hashes](data/assignment-scan-close.tar.sha256.json)

```sh
RUN_BROWSER_E2E=1 FORMS_ASSIGNMENT_SCAN_ONLY=1 E2E_BROWSER=webkit node js/tests/e2e-forms-reader-browser.mjs
```

![Hosted WebKit showed the occupied slot after Close](../../screenshots/issue-56-assignment-scan-close-before.png)

![The acknowledged close clears the slot with the refresh still pending](../../screenshots/issue-56-assignment-scan-close-after.png)

![The other review slot remains active at phone width](../../screenshots/issue-56-assignment-scan-close-phone.png)

### Run the PDF scan review in a dedicated browser check

The WebKit job for `fd1570e5` passed the JPEG scenario in 38.1 seconds. Its scan scenario next reported a 30-second assignment response wait, followed by a close assertion that hid the first error in the browser runner's summary. The earlier helper timed every assignment action using the same anonymous response predicate. The hosted screenshot shows the occupied scan slot with disabled controls. [Hosted WebKit job](https://github.com/link-foundation/meta-sovereign/actions/runs/47282328157/job/144876250656).

WebKit passed the earlier four-format group locally, including 31.2 seconds for the scan. The new mandatory `forms-assignment-scan` check opens its own fixture in each browser lane. It still checks OCR, source changes, reviewed provenance, five drained source sessions, zero submissions, and removal of the closed card while the session listing is blocked. Assignment response failures now name the action. Cleanup keeps the original failure and reports any separate cleanup error.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit FORMS_GROUP=forms-assignment-scan node js/tests/e2e-forms-reader-browser.mjs
node --test --test-concurrency=1 js/tests/ci-contracts.test.js
```

The registration check fails without the dedicated group and all 20 CI contract checks pass after registering it. The isolated local WebKit run also passes with the hosted reduced-effects preload. The earlier hosted response timeout remains unreproduced locally. [Run and source archive](data/forms-assignment-scan-ci.tar.gz) · [SHA-256 manifest](data/forms-assignment-scan-ci.tar.sha256.json)

The successor [lint job](https://github.com/link-foundation/meta-sovereign/actions/runs/47289636090/job/144895051648) flagged the error thrown directly in `finally`. The close helper now reports its error separately when the assignment has already failed. If the assignment succeeds and its close check fails, the close error still fails the test. The changed helper passes ESLint and the scan replay passes with five closed source sessions. [Logs and source](data/forms-assignment-cleanup-ci.tar.gz) · [SHA-256 manifest](data/forms-assignment-cleanup-ci.tar.sha256.json)

## Trace hosted linked attachment reads

[Hosted WebKit shard 9 at `09db5984`](https://github.com/link-foundation/meta-sovereign/actions/runs/47309281593/job/144963226382)
passed linked HTML, Markdown and PDF on log lines 1177, 1189 and 1201.
The redirected text attachment timed out on lines 1211–1218. The fixture
saw both attachment GETs and recorded a closed source session, zero model
calls and a review that was still busy at the draft-response deadline.
The [earlier shard at `552bdaf4`](https://github.com/link-foundation/meta-sovereign/actions/runs/47302195620/job/144939103673)
timed out while drafting from the linked PDF on lines 1233–1239.

The mandatory linked-instructions check sets `FORMS_SOURCE_DEBUG=1`. Its
trace distinguishes source startup, download cancellation, the temporary
reader, fetch, parsing, source validation and browser cleanup. The trace
contains fixed phase names, status, allowlisted media types and counts.
The duration limits remain the same.

Forty-five focused Node checks passed. The linked WebKit group with tracing
passed all five formats locally, including one model call only after each
complete source read and zero form submissions. The hosted timeout has
yet to recur with phase tracing enabled.

## Discard source results after Stop or a deadline

Source validation may finish after the reader has closed its browser. The
reader used to accept a validated document even if the owner stopped the
operation or the deadline elapsed while validation was pending.

The shared reader now checks cancellation again after validation. The tests
hold validation until each cancellation signal fires and reproduce both
missing rejections on the original code. The corrected reader closes its
owned session once and rejects the late result with the original Stop or
deadline code.

```sh
node --test --test-concurrency=1 js/tests/browser-preparation-owners.test.js
```

[Regression and focused runtime logs](data/assignment-validation-after-abort.tar.gz)
· [File hashes](data/assignment-validation-after-abort.tar.sha256.json)

## Review a monochrome PDF scan

On `04bb4189`, open the isolated Forms fixture and select the PDF instruction
link. **Inspect instruction links** returns `assignment-source-unreadable`
for the complete monochrome page. The PDF worker received one-bit grayscale
pixels and rejected their format during preview validation.

The worker now expands each row to RGB inside the existing bounded PNG
preview. It reads the packed bits in pixel order, skips row padding and
preserves the original PDF hash. The existing page and attachment limits
still apply. Open the preview and review or enter the transcription before
drafting. The resulting evidence links to the resolved PDF and binds the text
to the captured page and attachment.

The focused PDF test compares every output byte for a 420-pixel row width,
including the last pixel before padding and the first pixels on the next
row. The exact-parent Playwright fixture records an HTTP 400 and zero model
calls. After the fix, the inspection returns HTTP 200, Chromium decodes the
420 × 190 preview, and Draft stays disabled until transcription. At 390
pixels the private draft lists the resolved PDF without page overflow. The
fixture closes its form and both source sessions, with one model call, zero
submissions and zero external writes. Node, Deno and Bun each pass all 33
focused PDF and image source checks.

```sh
node --test --test-concurrency=1 --test-name-pattern='one-bit grayscale' js/tests/assignment-pdf.test.js
```

![Forms refuses the same complete monochrome scan on the parent revision](../../screenshots/issue-56-assignment-monochrome/before.png)

![Forms displays the monochrome scan for review](../../screenshots/issue-56-assignment-monochrome/review.png)

[Private draft with PDF provenance](../../screenshots/issue-56-assignment-monochrome/draft.png) ·
[Focused tests and Playwright evidence](data/assignment-monochrome-scan.tar.gz).

## Review a PDF scan with a soft mask

The isolated Forms fixture returned `assignment-source-unreadable` when the
only content on a PDF page was a complete scan with an image soft mask.
PDF.js provided RGBA pixels and emitted a scoped graphics-state operation to
disable the separate canvas mask for that image. The preview reader now accepts
that exact sequence and composites the pixels onto the white page. Existing
limits on page geometry, extra drawing, annotations, pixel count and output
bytes still apply.

```sh
node --test --test-concurrency=1 --test-name-pattern='soft mask' js/tests/assignment-pdf.test.js
node experiments/issue-56/assignment-scan-probe.mjs --soft-mask
```

The regression compares every PNG row at transparent, partially transparent
and opaque pixels and checks the original PDF hash. Before the fix, the
Playwright MCP fixture returned HTTP 400. With the fix, the same control
returned HTTP 200 and decoded a 420 × 190 preview. Drafting stayed disabled
until the transcription was entered. The private draft showed the resolved PDF
link. The fixture closed its browser sessions with one model call, zero form
submissions and zero external writes. Node, Deno and Bun each passed all 34
focused PDF and image source checks.

![Forms refuses the full-page masked scan](../../screenshots/issue-56-assignment-soft-mask/before.png)

![Forms displays the masked scan for transcription](../../screenshots/issue-56-assignment-soft-mask/review.png)

[Private draft with PDF provenance](../../screenshots/issue-56-assignment-soft-mask/draft.png) ·
[Regression and Playwright evidence](data/assignment-soft-mask.tar.gz).

## Review a PDF scan with rotated pages

Forms previously refused a complete scanned page when the PDF declared a
nonzero page rotation. The scan reader now applies the page's clockwise display
rotation to the decoded pixels before stacking pages in document order. The
preview retains the original PDF hash and uses the existing dimension, pixel
and output limits. Pages with annotations, incomplete images or additional
drawing operations still require a readable alternative.

```sh
node --test --test-concurrency=1 --test-name-pattern='follows page rotation' js/tests/assignment-pdf.test.js
FORMS_ASSIGNMENT_ROTATED_SCAN_ONLY=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/assignment-linked-mcp-fixture.mjs
```

The regression compares every RGB pixel, stacking order and white margin for a
three-page document with 90°, 180° and 270° page rotations. The phone-width
Chromium review changes from HTTP 400 to an inspectable 190 × 420 preview.
Drafting waits for transcription and records the resolved PDF destination. The
isolated fixture records one private draft request and zero form submissions
or GitHub writes.

![Forms refuses the rotated PDF scan](../../screenshots/issue-56-assignment-rotated-scan/before.png)

![Forms displays the scan at the PDF's declared orientation](../../screenshots/issue-56-assignment-rotated-scan/review.png)

[Private draft with PDF provenance](../../screenshots/issue-56-assignment-rotated-scan/draft.png) ·
[Regression and Playwright evidence](data/assignment-rotated-scan.tar.gz).

## Review a PDF scan with blank page margins

On `00b3c101`, open the linked scan fixture in Forms and choose **Inspect
instruction links**. The PDF has a single undistorted scan and a blank
20-pixel margin on each side. The reader refused it because its image
transformation had to fill the page exactly. Forms returned HTTP 400 with
`assignment-source-unreadable` before any draft request.

The preview includes the scan and its white margins at the original image
resolution. Margins must align to the image's pixel grid and fit within the
existing dimension, pixel and output budgets. The page rotation applies to the
image and margins together. The original PDF hash binds the preview to the
reviewed draft. The reader still refuses clipping, extra drawing, annotations
and nonuniformly scaled inset images.

```sh
node --test --test-concurrency=1 --test-name-pattern='PDF.*(scan|review evidence)' js/tests/assignment-pdf.test.js
FORMS_ASSIGNMENT_SCAN_MARGINS_ONLY=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/assignment-linked-mcp-fixture.mjs
```

The reader regression compares the full pixel layout for each quarter-turn.
Run the [Playwright sequence](../../../experiments/issue-56/assignment-monochrome-mcp.mjs)
with the fixture URL to verify the phone layout, review hold and draft provenance.
Add `before=1` to the URL when using the previous reader. The updated fixture
returns HTTP 200 and a 460 × 230 preview. It records one private draft and zero
submissions or external writes. QA24 still requires authenticated use and native
notification evidence.

![Forms refuses the scan with blank margins](../../screenshots/issue-56-assignment-scan-margins/before.png)

![Forms displays the complete scan with its margins](../../screenshots/issue-56-assignment-scan-margins/review.png)

[Private draft with the reviewed PDF source](../../screenshots/issue-56-assignment-scan-margins/draft.png).

## Select authored links in a text PDF

Choose the PDF instruction link in the Forms review, then select **Inspect
instruction links**. On `06349d77`, inspection succeeded without offering the
visible link to the assignment appendix. The PDF reader collected text and
discarded the link annotations.

The worker now uses the PDF's visible link labels and the shared instruction
label rules. A relative destination resolves against the final PDF URL after
redirects. Hidden annotations, blank regions, unrelated labels and URLs with
credentials are excluded. The appendix opens only when the owner selects it.
Draft provenance records both the resolved PDF and the selected document.

```sh
node --test --test-name-pattern='PDF exposes visible' js/tests/assignment-pdf.test.js
FORMS_ASSIGNMENT_PDF_LINKS_ONLY=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/assignment-linked-mcp-fixture.mjs
```

Run the same fixture with `node --import ./experiments/issue-56/assignment-pdf-links-parent.mjs`
to replay the earlier reader. The Playwright sequence is in
`experiments/issue-56/assignment-pdf-links-mcp.mjs`.

The focused regression verifies relative resolution, explicit selection and
refusal when the PDF changes the destination between inspection and drafting.
The 390-pixel Chromium fixture verified the complete flow with one private draft
request, zero form submissions and zero GitHub writes. This verifies text-PDF
link selection within QA24.

![Forms before PDF links were available for selection](../../screenshots/issue-56-assignment-pdf-links/before.png)

![Forms offers the appendix named in the PDF](../../screenshots/issue-56-assignment-pdf-links/review.png)

[Private draft with both sources](../../screenshots/issue-56-assignment-pdf-links/draft.png) ·
[Regression and Playwright evidence](data/assignment-pdf-links.tar.gz).

## Review a PDF with text and scanned pages

Open the linked scan in the mixed-PDF fixture and choose **Inspect instruction
links**. The reader at `a1d3b0f7` refuses the document with
`assignment-source-unreadable` when it encounters selectable text among the
scanned pages.

Forms shows each native text page and scanned preview in page order. Drafting
stays disabled until the owner transcribes every scanned page. The draft combines
native text and the approved transcriptions in order. It retains the resolved
URL and binds its source evidence to the exact PDF bytes. Missing, mismatched and
stale page transcriptions are refused before model use. Recognition can be
requested for one scanned page at a time.

```sh
node --test --test-name-pattern='complete review evidence' js/tests/assignment-pdf.test.js
node --test --test-name-pattern='reviewed mixed PDF' js/tests/assignment-image-source.test.js
FORMS_ASSIGNMENT_MIXED_PDF_ONLY=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/assignment-linked-mcp-fixture.mjs
```

Open the isolated fixture URL in Playwright and run
`experiments/issue-56/assignment-mixed-pdf-mcp.mjs`. For the before state, start
the fixture with `node --import ./experiments/issue-56/assignment-mixed-pdf-parent.mjs`
and add `before=1` to the URL. The Chromium comparison checks both previews,
native page order, the partial-review hold, the final draft source and phone
layout. It uses a fixture model and records zero GitHub writes and form
submissions. The model fixture receives the native text and the two approved
transcriptions in page order. Node, Deno and Bun each pass 46 focused checks,
including the CLI and both Lino encodings. QA24 still requires authenticated
use and native notification evidence.

![Forms refuses the mixed PDF before review is available](../../screenshots/issue-56-assignment-mixed-pdf/before.png)

![Forms shows selectable text between the separate scan reviews](../../screenshots/issue-56-assignment-mixed-pdf/review.png)

[Private draft with the reviewed PDF source](../../screenshots/issue-56-assignment-mixed-pdf/draft.png) ·
[Regression and Playwright evidence](data/assignment-mixed-pdf.tar.gz) ·
[Evidence hashes](data/assignment-mixed-pdf.tar.sha256.json).

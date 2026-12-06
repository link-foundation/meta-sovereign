# Test assignment repositories (languages: en • [zh](ASSIGNMENT-PUBLICATION.zh.md) • [hi](ASSIGNMENT-PUBLICATION.hi.md) • [ru](ASSIGNMENT-PUBLICATION.ru.md))

[PR 57](https://github.com/link-foundation/meta-sovereign/pull/57) adds reviewed GitHub publication to the existing assignment hold. Open/read a form in **More → Forms**, choose a profile and plan its answers. A recognized assignment holds ordinary answers and PDF uploads until its repository is confirmed. Existing **Verify and save repository link** controls remain available.

Enable the local draft model in Questions/Forms settings first. GitHub publication uses the server's authenticated `gh` CLI and Git credentials; account credentials stay on the server. In the publishing panel, choose `owner/repository`, public/private visibility, an optional HH vacancy URL and additional employer aliases. **Draft issue and repository plan** reads context and saves a private preview; it does not create a repository or issue. Review the exact English issue, requirements, language, stack, template source and visibility, then publish explicitly. Without a server capability, the publication controls are unavailable.

A vacancy URL opens a separate owned browser using the saved `assignments` browser policy and headed default. Log in manually when needed. The reader captures visible title, employer, skills and description, closes its browser and caches only a successful read. Refresh is explicit. An exact form link in actual saved HH messages can supply the vacancy, including original/redirect URL aliases. Conflicting vacancy associations require an explicit URL. No chat association means the preview discloses unavailable vacancy context and the model chooses a fitting supported stack.

The vacancy field, CLI `--vacancy` and Lino `vacancyUrl` accept an HH URL or a numeric ID such as `12345`. The saved review shows the canonical HH link. Restoring or recovering the same draft keeps its reviewed vacancy and capture time. The issue copy check covers six consecutive words from the private vacancy description as well as form and linked instructions.

When Forms finds an instruction link in the task section, choose it from **Instruction links in the form** or enter a readable alternative in **Instruction document URL**. Drafting requires a source when the form contains a detected link. A separate owned browser reads visible HTML, plain text, literal Markdown (`text/markdown`) and PDF text after you request the draft. It can also read plain-text and Markdown attachments served as UTF-8. Review the resolved link and capture time beside the draft. The private saved draft retains the captured text and fingerprint for restore and publication. HTML capture excludes hidden text, editable answers and form values. Further links in the instructions stay unopened.

PDF capture supports selectable text on every page, including PDF attachments, within 2 MiB, 20 pages and 30,000 characters. The review labels the source **PDF text used**. Choose **Inspect instruction links** to review and transcribe a scan with one image per scanned page, including supported blank margins. The original PDF must fit within 2 MiB, the combined scan layout within one million pixels, and its preview within 512 KiB. For other image-only PDFs, embedded documents, blocked or oversized sources, supply a readable text version.

For a linked static PNG, JPEG, WebP or GIF, choose **Inspect instruction links** and transcribe the captured preview before drafting. This also works for an image you select from another instruction document. Review the resolved link beside the draft. The private draft keeps your text and the hash of the image. If the image or its final URL changes, inspect it again before reusing the text. Images must fit within 512 KiB, 4,096 pixels on either side and eight million pixels total.

The current primary **Recommended CI/CD Templates** table in Hive Mind is read before the built-in fallback. The preview identifies fallback use. An explicitly named role language takes precedence over incidental technologies. Actual GitHub templates use `gh repo create --template`; other template repositories are cloned with their history and pushed. Existing target files are preserved while missing workflows and template history are added. A target that already has a pipeline retains it. Reruns update the uniquely marked assignment issue and repair a missing pipeline after a fresh preview.

Use **Template language** to choose a supported language explicitly. The preview identifies your choice and the resulting template. Changing the selection clears the preview for a fresh review. Restoring a saved draft restores its choice, and recovery keeps the choice from the issued draft. The default uses the vacancy or assignment.

For instructions received outside a form, open **Draft from assignment instructions** in Forms. Enter the target repository and either paste the instructions or enter a readable instruction document URL. Review and publish using the same controls. Restore the latest saved draft by entering the same target. Pasted text is stored privately with the saved draft and restored for review. The publication receipt confirms the repository and issue alone. Form associations use the form’s own review.

English prose, known employer names/inflections/transliterations and six consecutive source words have conservative local checks across both form and linked instructions, including the document title. Review fidelity and aliases the application cannot infer. A written assignment's issue retains **Deliverable and stack** instructions and a final **Stack** section requesting Markdown under `docs/`, original-language output, source length limits, a proposed stack and a README linking to the result. Publication confirms repository, workflow files and issue readback; it does not execute the assignment, certify CI success or submit the employer's form.

## CLI

Use a saved inspection from `forms-read`, or inspect an actual form with `--url`. Configure the model through the existing `answers model` commands. Commands below use the `meta-sovereign` executable:

```sh
meta-sovereign test-assignment task-name --file=inspection.json --vacancy=https://hh.ru/vacancy/12345 --visibility=private --employer='Employer alias' --dry-run --store=./store
meta-sovereign test-assignment owner/task-name --file=inspection.json --vacancy=12345 --visibility=private --store=./store
meta-sovereign test-assignment owner/task-name --file=inspection.json --source=https://example.org/instructions --language=python --dry-run --store=./store
meta-sovereign test-assignment owner/task-name --from=instructions.txt --dry-run --store=./store
cat instructions.txt | meta-sovereign test-assignment owner/task-name --from=- --dry-run --store=./store
meta-sovereign test-assignment owner/task-name --source=https://example.org/instructions --dry-run --store=./store
meta-sovereign test-assignment --draft-id=assignment-draft:UUID --store=./store
meta-sovereign test-assignment owner/task-name --review-slot=form-1 --dry-run
meta-sovereign test-assignment --draft-id=assignment-draft:UUID --server=http://127.0.0.1:8787
```

A bare name resolves the authenticated owner, or accepts `--owner`. Private visibility is the default. `--dry-run` saves and prints the preview. Without it the CLI publishes the generated draft. Recover the exact printed `draft.id` with `--draft-id`; recovery does not run the model again. `--vacancy-snapshot` accepts a bounded Lino snapshot with `title`, `description`, `company` and `skills` in place of `--vacancy`. `--refresh-vacancy=true` rereads the canonical URL for a new draft. SIGINT/SIGTERM stop and drain owned model, browser and command work before the store closes.

`--from=<form-url>` is an alias for `--url`. A local file or piped `--from=-` accepts UTF-8 instructions up to 30,000 characters. An instruction `--source` used alone selects a standalone document. A `--source` used with a form records the linked document alongside the form instructions.

For a linked PNG, JPEG, WebP, still GIF, supported PDF scan or supported Word picture, run
`test-assignment --inspect-source=<instruction-url>` first. The inspection returns private JSON with the
captured preview as base64 in `documents[].preview` and the matching `evidence.requestedUrl` and
`evidence.fingerprint`. PDF and Word receipts bind the original document and the image preview.
A PDF scan can contain multiple pages. Each scanned page must contain one
complete image without additional drawing or annotations. The preview applies
the PDF page rotation and preserves blank margins that align to exact image
pixels. The combined preview is limited to one million pixels.
A Word picture must be a single embedded PNG or JPEG displayed inline in an otherwise empty DOCX body.
Review the preview and use the URL and fingerprint in a local Lino file with your transcription.
Keep the receipt and transcription file private.

Repeat the inspection with `--recognize=<image-fingerprint>` to suggest a transcription. English is the default. Add `--recognition-language=rus` for Russian. The Lino Sources operation accepts `recognitionLanguage` and returns the selected language and text in `documents[].suggestion` for that capture. In Forms, choose **Text language**, then **Suggest transcription** and **Copy suggestion for review** to copy it into an empty review field. Check the editable transcription against the preview before drafting. Manual entry remains available for other languages and images above one million pixels.

```lino
(
  (
    url "https://instructions.example.test/instructions.png"
    fingerprint "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    text "Reviewed instruction text."
  )
)
```

```sh
meta-sovereign test-assignment owner/task-name --source=https://instructions.example.test/instructions.png --source-transcriptions=reviewed.lino --dry-run --store=./store
```

With an active Forms review, the command can read the current page in its existing browser slot. `--review-slot` identifies the open slot. The server selects a single open review containing visible assignment instructions when you omit the slot. Choose a slot if several qualify, or retry when the review becomes available. The reader keeps the current page and any pending fill plan in place. Use `--source` with `--review-slot` or an explicit `--server` to include linked instructions in the active review. A detected link requires `--source`.

Active review drafts use the running Forms server at `http://127.0.0.1:8787` by default. Select a different origin with `--server` and binary Lino with `--binary`. Recover the printed draft ID with `--draft-id` and the same `--server`. The server owns the draft, model settings and publication ledger. A bare repository name uses the CLI's signed-in GitHub owner. Use `owner/repository` to specify the target explicitly.

## API and recovery

Trusted POST endpoints use the existing text/binary Lino negotiation:

For a current Forms review, `/draft` and `/restore` accept a `reviewSlot` (named slot, or `null` for a unique match), or a `reviewId` with the Forms UI inspection and revision. A changed instruction set requires a fresh read and plan before the UI drafts again.

| Endpoint                        | Input                                                                                                                                                                | Result                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `/api/forms/assignment/draft`   | `inspection`, current assignment `revision`, `target`, `visibility`, optional `vacancyUrl`/`vacancy`, `sourceUrl`, `languageOverride`, `refreshVacancy`, `employers` | Private saved `draft`, optional `sourceEvidence` and `languageOverride`, and `state: draft` |
| `/api/forms/assignment/restore` | `inspection`, current assignment `revision`                                                                                                                          | Saved draft and whether publication was attempted; no GitHub/model calls                    |
| `/api/forms/assignment/publish` | `draftId`                                                                                                                                                            | Verified repository, issue and new assignment revision, or retained `uncertain` phase       |

For a standalone draft, pass `standalone: true`, `target`, `visibility` and exactly one of `sourceText` or `sourceUrl` in the same draft endpoint. Restore with `standalone: true` and `target` to obtain the saved draft, attempt state and any pasted text. Publish with `draftId`. The standalone receipt has the verified repository and issue. Private `standalone-assignment:` records retain the latest draft selection by normalized repository target.

Inspect linked instructions using `/api/forms/assignment/sources` with `sourceUrl` and optional `sourceLinks`. An image receipt has scope `image-transcription-required` and a private base64 preview. Submit each reviewed image to `/draft` in `sourceTranscriptions` as a record with `url`, `fingerprint` and `text`. Use the receipt's requested URL and fingerprint. The draft returns `reviewed-image-text` evidence with the hash and dimensions.

For a PDF with selectable text pages and supported scans, Forms displays each page in order. Review every scanned page before drafting. An inspection receipt with scope `pdf-transcription-required` returns the ordered `pdfPages`. In `sourceTranscriptions`, provide the PDF's requested `url`, document `fingerprint` and `pages`, an ascending list of `{ page, text }` records for just the one-based scanned pages. The CLI accepts the same shape in a private `--source-transcriptions` Lino file. The draft returns `reviewed-pdf-text` evidence with the original PDF hash and review fingerprints. A different PDF at the same address requires fresh review.

Pass the image fingerprint, or the fingerprint of a single scanned PDF page, as `recognize` in the Sources endpoint. A successful response includes `suggestion` with `fingerprint`, `language: eng` and `text` on the matching document or page. Only `sourceTranscriptions` carries the owner's reviewed text into a draft.

Writes flush private intent before issue. Lost responses stay uncertain and keep the form held. **Recover the same publication** checks actual identity and marked-issue readback without repeating unknown creations. After reopening the form, read/plan it and choose **Restore saved draft after reopening**, then recover that draft. A changed assignment/model, another pending draft, recreated repository or owner-edited issue refuses stale publication. Unknown outcomes without a positive receipt remain unresolved for manual inspection.

After successful publication, the Forms review links to both the repository and its confirmed issue. Reading and planning the same assignment again restores both links from the saved receipt. The CLI `forms-plan` and both Lino encodings expose the issue in `planning.assignment.issue`. The employer's link field still gets the repository URL. Complete and review the assignment before submitting. A manually verified repository has only its URL. Changed instructions require a new review.

Private version-1 namespaces are `assignment-draft:` (reviewed prose/context), `assignment-publication:` (issued effects/receipts), `assignment-vacancy:` (successful snapshots) and `form-vacancy:` (exact aliases and HH message provenance). Existing record shapes are unchanged. These records can contain private assignment and vacancy text; ordinary backup/storage policy applies. Optional identifier/state tracing uses the existing default-off question diagnostics.

See [implementation and verification evidence](case-studies/issue-56/assignment-publication.md). Complete provider workflows and the other open requirements in issue 56 remain unfinished.

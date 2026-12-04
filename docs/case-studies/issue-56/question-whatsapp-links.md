# WhatsApp Cloud question destinations and captions

Issue [#56](https://github.com/link-foundation/meta-sovereign/issues/56),
PR [#57](https://github.com/link-foundation/meta-sovereign/pull/57), 2026-11-23.

Import a WhatsApp Cloud payload containing a familiar question and the
`referral` for the ad or post that started the conversation. On `a57f60cd`, the
shared Automation preview marks the saved answer approved and omits the
destination. The normalizer reads top-level captions, which leaves native
image, video and document captions out of the question text.

The adapter now preserves exact referral `source_url` and contact-card
`urls[].url` values, including their path, query and fragment. It reads the
nested caption for each media type. The media download URL stays on the
attachment. Review displays destinations as literal text, and changing only a
destination invalidates an earlier review. Contradictory or oversized
destination data, unknown provider messages and captions that disagree with
saved text block automatic planning. Linked turns stay out of learned answer
rules. [Meta webhook payload reference](https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api?entity=request-13382743-2309e8d8-c804-4053-a070-fc2d0371ba52).

Earlier records with a retained raw referral can recover it directly. Older
records with a dropped media caption need the original payload imported again
to restore that text to history.

## Reproduction and verification

Use a disposable checkout for the parent replay. With dependencies installed,
run the focused regression and production preview from the repository root.

```sh
python3 -B experiments/issue-56/question-api-links-parent.py --whatsapp
node --test --test-concurrency=1 js/tests/question-whatsapp-links.test.js
export RUN_BROWSER_E2E=1
python3 -B experiments/issue-56/question-api-links-parent.py --whatsapp --browser
node experiments/issue-56/question-whatsapp-links-browser.mjs
```

All nine dedicated checks fail at the published parent. The corrected source
passes 114 focused Node checks and 97 Deno tests with 27 substeps. The tests
exercise the production adapter with synthetic Cloud payloads, shared planning
and final-history revalidation, private learning, the CLI and both Lino
encodings. The explicitly confirmed send and the ordinary text control use
disposable send stubs. The browser scenario runs in the hosted
question-templates group.

Production Chromium shows the full destination and the required review at
desktop and phone widths. Independent Playwright MCP verifies the translated
labels and review hold in English, Russian, Hindi and Chinese. Four preview
POSTs return HTTP 200. Reload leaves the preview closed, the fixture logs zero
sends, and the browser makes zero destination requests. The console records
Chromium cache write errors. The inspection finds no page exceptions, and both
the browser and fixture server close.

![Parent phone preview approves the answer without the referral](../../screenshots/issue-56-question-whatsapp-links/before-phone.png)
![Corrected phone preview displays the referral and requires review](../../screenshots/issue-56-question-whatsapp-links/after-phone.png)

The [archive](data/question-whatsapp-links.tar.gz) and
[SHA-256 manifest](data/question-whatsapp-links.tar.sha256.json) preserve the
focused runs, screenshots, source and browser diagnostics. Verification supplies
the payload directly to the Cloud adapter. A later [signed callback](whatsapp-signed-webhook.md)
extends this path. Authenticated WhatsApp delivery remains unverified.
Exact-source hosted checks and the rest of QA04 remain open. The issue inventory
still has 88 verified and 30 open criteria.

## Contact-card email and phone review

The Cloud contact-card payload carries website, mailbox and phone fields in
separate arrays. Import a card with those three fields, then import a distinct
message asking a familiar question in the same conversation. At
`b32edc48231619ef117dd4bd151b73a91985b4b2`, the import retains the website
alone and the Automation preview excludes the whole turn because the card has
an empty body. [Meta contact-card fields](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/contacts-messages).

The shared preview now shows the literal website, mailbox and phone above the
review status. The card contributes destination evidence while the approved
answer keeps its original wording. A card by itself produces zero drafts.
Phone punctuation is removed from the review destination while the raw card
remains in storage. An account ID alone, malformed fields, contradictory
stored values and excess targets leave destination evidence unverified. Older
website-only records recover the additional fields when the raw card is
available and its web destinations agree exactly.

From the repository root, run the focused regression or start the production
preview fixture.

```sh
node --test --test-concurrency=1 js/tests/question-whatsapp-links.test.js
node experiments/issue-56/question-whatsapp-links-browser.mjs --whatsapp --contact
RUN_BROWSER_E2E=1 node experiments/issue-56/question-whatsapp-links-browser.mjs --contact
```

The parent regression found just the website. On the corrected source, 44
focused checks pass on Node, Deno and Bun. They cover the adapter, the CLI, both
Lino encodings, a changed contact number invalidating confirmation and the
zero-send hold until explicit confirmation against a stub. Chromium and
WebKit pass the production preview. Independent Playwright MCP verifies
1180 px and 390 px widths, two HTTP 200 previews, zero destination requests and
zero sends. The fixture favicon returned HTTP 404. The fixture and browser
closed.

![Parent preview excludes the contact card and following question](../../screenshots/issue-56-whatsapp-contact/before.png)
![Corrected desktop preview shows three destinations and holds the answer for review](../../screenshots/issue-56-whatsapp-contact/after.png)
![Corrected phone preview shows the destinations and unchanged answer](../../screenshots/issue-56-whatsapp-contact/after-phone.png)

The [contact-card verification archive](data/whatsapp-contact.tar.gz) and
[hash manifest](data/whatsapp-contact.tar.sha256.json) retain the source,
parent regression and browser receipts. Verification uses a synthetic
Cloud payload passed through the production adapter. Live Cloud intake,
authenticated provider confirmation and the rest of QA04 remain open.

## Import a saved Cloud webhook event

Save a WhatsApp Business Cloud messages event containing an inbound contact
card and a separate question as event.json. At
4a78be3adbee1b7927376a01b254cfd167e6b59c, Connections accepted the file but
reported zero messages. The CLI and the two Lino encodings used the same
text-export parser and also reported zero. A Cloud read without supplied
event data looked like a successful empty inbox.

Connections accepts Cloud JSON as a file or pasted text. An online import
uses the existing archive upload so the shared Automation preview reads the
same messages. The offline app imports into its device store and shows the
messages in Chat. Use the existing CLI import or either Lino encoding to
import the same saved event.

```sh
node experiments/issue-56/whatsapp-cloud-import-server.mjs --payload > /tmp/whatsapp-cloud-fixture.json
npx meta-sovereign import --source=whatsapp --file=/tmp/whatsapp-cloud-fixture.json --store=/tmp/whatsapp-cloud-fixture-store
node --test --test-concurrency=1 js/tests/whatsapp-cloud-import.test.js
RUN_BROWSER_E2E=1 npm run test:e2e:whatsapp-cloud-import
```

The importer validates the envelope and message identities before writing.
It preserves the contact destinations and supports native business-scoped
sender IDs when the message omits the phone number. The same saved event can
be replayed with stable message IDs. Status-only events report zero message
imports. Cloud inbox reads without an event report the unavailable history
capability. Import accepts files up to 4 MiB to fit provider events and
whitespace from saving them as JSON. [Meta webhook overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/).
[Message and sender fields](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/).

The published parent fails four focused regressions. The corrected revision
passes 68 checks on Node and Bun and 51 Deno tests with 27 substeps. Chromium
and WebKit verify file import, paste, the shared review and offline Chat.
Playwright MCP confirms HTTP 200 on the import and Preview, all three
destinations at 390 px, zero external requests and no page exceptions.

![Parent Connections reports zero messages from the Cloud JSON file](../../screenshots/issue-56-whatsapp-import/before.png)
![Connections reports two messages from the same Cloud JSON file](../../screenshots/issue-56-whatsapp-import/after.png)
![The imported contact's three destinations appear on the phone-width Automation preview](../../screenshots/issue-56-whatsapp-import/after-phone.png)

The [verification archive](data/whatsapp-cloud-import.tar.gz) and
[hash manifest](data/whatsapp-cloud-import.tar.sha256.json) preserve the
regressions, production browser checks and fixture receipts. The fixture
sends zero messages. Authenticated webhook delivery, full provider history
and the remaining QA02, QA04 and QA06 scopes are open.

## Contact cards in an exported chat ZIP

The ZIP importer also preserves the destinations in a `.vcf` attached to an
exported chat. It checks for a unique member beside the chat text, then
verifies the bounded size, ZIP integrity, UTF-8 encoding and card structure.
The shared planner includes the exact phone, mailbox and website in the
next question's turn. A plain text export, missing member or duplicate
member leaves the turn unavailable for reuse. Earlier imports that stored
the contact attachment without destinations are also treated as unverified.

Run `node --test --test-name-pattern='WhatsApp ZIP uploads' js/tests/archive-upload.test.js`.
Before the fix, the HTTP import stored the attachment without its
destinations. The regression verifies the imported attachment and exact
turn, rejects a decoy with the same filename in another directory and checks
the temporary upload is handled by the normal import route. Focused upload,
media, WhatsApp and Telegram tests completed on Node, Bun and Deno.

## Keep menu selections out of question automation

A WhatsApp Cloud list reply contains a selected title and a reference to the
business message. The importer now displays that title and keeps the reply
reference. An interactive selection ends the unanswered turn used by question
automation. This includes template quick replies and interactive button or
list responses. Their labels come from the business menu. A subsequent
ordinary message can start a new question, with its own evidence. The planner,
the final delivery check and archive learning also honor this boundary in
older records that retain the original event. Chat keeps the visible
selection. [Meta's interactive reply sample](https://github.com/fbsamples/whatsapp-api-examples/blob/de70ee908a67026e642aaee3703d20464e2a9466/interactive-messages-js/list-and-button-basic/index.js#L148-L178).

Run `node --test js/tests/question-whatsapp-links.test.js`. The published
parent `43cf4e49` fails three regressions. It displays the list title as empty
and prepares one approved answer when the selected button label matches a
saved rule. The correction passes 37 focused Node checks and 20 each on Deno
and Bun, plus 26 Node checks for shared turns, learning and choices.
The CLI and both Lino encodings return zero drafts. A previously
prepared draft fails the delivery check and the archived menu label supplies
no learned rule.

The production Chromium preview captures the exact parent and correction at
desktop and phone widths. A focused WebKit run also returns zero drafts.
Independent Playwright MCP confirms HTTP 200 and
zero drafts at 390 px, with no overflow or page exceptions. The fixture
reports zero sends and closes. Its favicon returns HTTP 404. These checks
use synthetic Cloud events. Authenticated WhatsApp acceptance and the
remaining QA04 provider cases are open.

![Parent preview proposes one approved reply for a menu selection](../../screenshots/issue-56-whatsapp-selection/before-phone.png)
![Corrected preview reports zero drafts for the same selection](../../screenshots/issue-56-whatsapp-selection/after-phone.png)

[Verification logs](data/whatsapp-selection-boundary.tar.gz) ·
[File hashes](data/whatsapp-selection-boundary.tar.sha256.json).

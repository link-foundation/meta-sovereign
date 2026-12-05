# Telegram native contact cards in question review

The shared question planner now retains the destinations in a Telegram
contact card that arrives before a question. Exact approved text still
requires review for that turn. A card alone produces no draft. The review
shows the literal phone, mailbox and website values as text. A saved
destination change invalidates prior confirmation even if the answer and
visible question text stay identical.

The Bot API and MTProto adapters already retain the native message, including
the primary phone and inline vCard. The Desktop JSON importer has an explicit
phone and may point to a separate file. The planner uses phone, email and
HTTP(S) destinations from one bounded vCard and refuses malformed data,
ambiguous formats or unverified properties. A standalone JSON export naming
an unavailable vCard leaves the turn unavailable for reuse. No source path
is opened, and the card does not modify the address book. [Bot API contact](https://core.telegram.org/bots/api#contact)
· [MTProto contact media](https://core.telegram.org/constructor/messageMediaContact)
· [Desktop JSON writer](https://github.com/telegramdesktop/tdesktop/blob/b16daff6df63e8a812bc2b52a04ff243f67a7d3f/Telegram/SourceFiles/export/output/export_output_json.cpp#L2154).

Run `node --test --test-concurrency=1 js/tests/question-telegram-card.test.js`
against the adapters, shared planning, CLI and both Lino encodings. With the
previous Telegram metadata reader, all three cases fail. Node, Bun and Deno
each passed 30 focused checks with the correction, including the existing
Telegram, WhatsApp and address-book regressions.

The production browser fixture is
`experiments/issue-56/telegram-native-card-browser.mjs`. Its previous
Chromium preview has zero drafts for the contact-and-question turn. Chromium
and WebKit now show the three exact destinations on one reviewed draft.
Both verify zero sends, and the page fits at 390 px.
An independent Playwright MCP session verified the same three destinations at
390 px without opening them or making an external request. The fixture
reported zero sends and closed its resources. The console records a favicon 404.

![Previous preview without a draft](../../screenshots/issue-56-telegram-native-card/before.png)
![Preview with exact destinations and a review requirement](../../screenshots/issue-56-telegram-native-card/after.png)
![Independent phone-width review](../../screenshots/issue-56-telegram-native-card/mcp-phone.png)

Telegram Desktop ZIP uploads also read the card from the exact export folder
that contains `result.json`. The importer checks for a unique member and
verifies its declared byte count, ZIP checksum, UTF-8 encoding and card
structure. Missing files, duplicate names and references outside that export
folder leave the contact unavailable for reuse. [Desktop sidecar writer](https://github.com/telegramdesktop/tdesktop/blob/b16daff6df63e8a812bc2b52a04ff243f67a7d3f/Telegram/SourceFiles/export/data/export_data_types.cpp#L1581).

Run `node --test --test-name-pattern='Telegram ZIP uploads' js/tests/archive-upload.test.js`
for the HTTP upload regression. The previous importer returned `links: null`
for the valid nested export. The corrected importer returns all three
destinations, and the same check covers wrong-root, duplicate, and
incorrect-size entries. Focused upload, media and Telegram question tests
passed on Node, Bun and Deno.

Authenticated provider receipts and the other remaining QA04 cases still
require verification.

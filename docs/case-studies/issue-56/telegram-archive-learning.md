# Learn from Telegram Desktop account exports

A Telegram Desktop account export can provide `personal_information.user_id`, a typed `from_id` for each message, an explicit reply target, and edit timestamps. The previous importer saved each message and its sender but omitted direction and edits. It interpreted a reply as a chat-scoped native number even when the import assigned the target a different stored ID. Chat displayed an unresolved quote and archive learning found no outgoing answer.

The importer now matches the exported numeric account ID against the exact typed user sender ID. Identical display names, a missing actor ID, and a channel with the same numeric ID do not establish ownership. Local reply references resolve to the actual imported record, including legacy bare IDs and the scoped IDs used when two chats share a message number. A reply carrying an explicit external peer stays separate, even when that message number appears in the current chat. The Unix edit value is preferred. A valid text-only edit marker indicates an edit with unknown absolute time. Only available wording is counted, with a coverage notice for the missing earlier versions. [Telegram Desktop account identity](https://github.com/telegramdesktop/tdesktop/blob/935876fa0723973bcccdc7a62bf710a1c7b71599/Telegram/SourceFiles/export/output/export_output_json.cpp#L2546-L2558), [message dates and peers](https://github.com/telegramdesktop/tdesktop/blob/935876fa0723973bcccdc7a62bf710a1c7b71599/Telegram/SourceFiles/export/output/export_output_json.cpp#L1560-L1633), [cross-peer reply semantics](https://github.com/telegramdesktop/tdesktop/blob/935876fa0723973bcccdc7a62bf710a1c7b71599/Telegram/SourceFiles/export/data/export_data_types.cpp#L2899-L2909).

## Reproduce and verify

- Run `node --test --test-concurrency=1 js/tests/telegram-archive-learning.test.js`. The finite fixtures use the public archive importer and shared learner. They check stable source IDs, reimported frequencies, split replies, absent owner IDs, equal display names, a repeated message number across two chats, an explicit reply to another peer, and edit-history coverage.
- Run `node experiments/issue-56/telegram-archive-learning-ui.mjs --before` for the previous importer at `06925f48`. Run the same command without `--before` for the current importer, with the production bundle built by `npm run build:web`. Each command prints its own local fixture URL. Open `/#chat=telegram%3A700` and the Learn from conversations section under Automation. Stop each server with Ctrl+C.
- Node and Deno each passed 39 focused checks. Playwright MCP confirmed the previous importer inspected three records with zero proposals. The corrected Chat quote shows the actual question and pressing Enter on the quote highlights that message. The learning preview shows one observed answer for the two consecutive bubbles and one incomplete edit chain. The isolated browser and servers were closed. The fixture has no Telegram account and the optional live chat endpoints accordingly return 404.

The [verification archive](data/telegram-archive-learning.tar.gz) contains the three failing parent regressions, both focused runs and the browser observations.

![Before, unresolved quote and incoming placement for the owner’s answer](../../screenshots/issue-56-telegram-archive-learning/before.png)

![After, the owner’s reply quotes the original question and shows its edit marker](../../screenshots/issue-56-telegram-archive-learning/after.png)

![The learning preview shows one observed turn and an incomplete edit history](../../screenshots/issue-56-telegram-archive-learning/preview.png)

This advances QA02 and QA06. Complete authenticated provider retrieval and the remaining cross-provider learning requirements are still open.

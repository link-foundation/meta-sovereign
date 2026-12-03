# X direct message receipts

The X API returns `data.dm_event_id` and `data.dm_conversation_id` after sending a direct message. Both values belong to the result of the write. The sender checks that the conversation matches the one requested. For a new one-to-one conversation, the returned conversation must include the requested participant. [Pinned X TypeScript response schemas](https://github.com/xdevplatform/xdk-typescript/blob/1feabf569e3be7c83cf825dacb11e6733de2f47a/src/schemas.ts)

To reproduce the earlier behavior, route a confirmed Chat message through the X adapter using a fixture response with a valid conversation and event ID. The earlier Chat result used a generated local message ID. Repeat with an empty successful response and observe that it was accepted without a provider receipt. Save an opt-out during request preparation and observe the write still reached the request transport.

Run the focused checks from the repository root.

```sh
node --test js/tests/x-chat-receipts.test.js js/tests/send-sync-honesty.test.js js/tests/x-publishing-auth.test.js js/tests/hh-chat-send-restart.test.js
deno test -A --no-check js/tests/x-chat-receipts.test.js js/tests/send-sync-honesty.test.js js/tests/x-publishing-auth.test.js js/tests/hh-chat-send-restart.test.js
```

Three reproductions failed on `611ad814`. The updated source passed 50 checks in each runtime. Text and binary Lino return the same provider message ID for the same send ID. A missing or contradictory receipt stays uncertain on retry without a new provider attempt, browser fallback, or fabricated history. Automated history uses the same provider identity. An opt-out saved during request preparation prevents transport dispatch.

The checks used an isolated server and mock X transport. Authenticated provider delivery and the rest of QA20 remain open.

# WhatsApp Business Cloud delivery receipts

Sending a WhatsApp Cloud reply previously saved a locally generated message
ID and showed “Sent” as soon as the API responded. The signed callback could
save incoming messages but did not connect a status event to that reply.
The before screenshot uses the published outgoing adapter and Chat bundle.

A Cloud reply now keeps Meta's outgoing message ID and starts in **Accepted**.
The signed callback checks the configured business account and phone. It
only updates an outgoing Cloud message with the same native ID, recipient
and opaque correlation value when the event supplies one. A recent receipt
that reaches the callback before its local message can be retried by Meta.
Duplicate and out-of-order receipts leave confirmed delivery and read states
intact, and unrelated or deleted rows produce no new message.

Chat shows acceptance, delivery, read status or the provider's failure on
that message. A provider failure never enables the local outbox's retry
button. Connections reports the event's delivery update count. The CLI
can read the same receipt using `chat delivery --id=msg:whatsapp:<message-id>`
over either Lino encoding. Accepted and failed replies remain outside saved
answer learning. See [Meta's Cloud API response](https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/message-api/)
and [signed message status events](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages/status/).

## Reproduce with a disposable fixture

```sh
python3 -B experiments/issue-56/whatsapp-delivery-parent.py
node --test --test-concurrency=1 js/tests/whatsapp-delivery.test.js js/tests/whatsapp-webhook.test.js js/tests/live-connectors.test.js js/tests/message-parity.test.js
RUN_BROWSER_E2E=1 npm run test:e2e:whatsapp-webhook
```

The parent lacks the native link and treats an ambiguous receipt as a
successful send. Both are covered by failing parent assertions. The
corrected focused runs pass 45 tests on Node, 45 on Bun and 28 Deno tests
with 27 steps. Chromium and WebKit verify that signed receipts update the
open Chat and preserve the unsent draft. A reload retains the read status,
and the fixture records one mock Graph request. An independent Playwright
MCP run confirms the message ID, one
bubble, the Connections receipt, no uncaught browser errors and no requests
outside the disposable fixture.

| Published parent                                                                                          | Corrected Chat after API acceptance                                                                                 |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| ![A checkmark indicates Sent under the local ID](../../screenshots/issue-56-whatsapp-delivery/before.png) | ![A clock indicates API acceptance on Meta's message ID](../../screenshots/issue-56-whatsapp-delivery/accepted.png) |

| Signed failure                                                                                     | Signed delivery                                                                                         | Signed read                                                                                           |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ![The provider failure on the same reply](../../screenshots/issue-56-whatsapp-delivery/failed.png) | ![The delivered reply shows two checkmarks](../../screenshots/issue-56-whatsapp-delivery/delivered.png) | ![The read reply shows highlighted checkmarks](../../screenshots/issue-56-whatsapp-delivery/read.png) |

![Connections reports one delivery status update from the signed event](../../screenshots/issue-56-whatsapp-delivery/connections.png)

The fixtures use synthetic credentials, offline signatures, and a mock Graph
endpoint. Authenticated delivery, complete provider history and the remaining
question flows still need verification for QA02, QA04 and QA06.

[Evidence archive](data/whatsapp-delivery-receipts.tar.gz) and [SHA-256 manifest](data/whatsapp-delivery-receipts.tar.sha256.json).

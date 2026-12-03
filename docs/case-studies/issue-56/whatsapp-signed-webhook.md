# Signed WhatsApp Business Cloud intake

[Issue 56](https://github.com/link-foundation/meta-sovereign/issues/56) requires
shared messaging and question handling across providers. Saved WhatsApp events
already entered the same archive, Chat and answer review. The previous
JavaScript server accepted only the saved archive or an event supplied to its
source adapter. Meta's callback handshake received HTTP 404. A signed POST
with Meta-compatible response negotiation received HTTP 406 before the server
could consider the event.

An opt-in private-device callback now verifies the exact challenge and the
HMAC of the raw UTF-8 bytes, checks the configured business and phone IDs,
and admits only new inbound message IDs. The message-version queue excludes
replayed, concurrently written and locally deleted IDs. Acknowledgment follows
the store flush. Invalid signatures, foreign batches, oversized or interrupted
bodies and a locked store cannot add messages. Receipt status is limited to
the current worker and counts newly saved messages. This intake test includes
status-only events for unknown, inbound and deleted messages. A later
[delivery receipt update](whatsapp-delivery-receipts.md) handles statuses for
the exact outgoing message.

Connections shows a configured callback waiting for its first signed event,
the most recent accepted event and the new message count. A failed refresh
shows uncertainty while keeping the last confirmed receipt visible. Chat
shows the inbound turn, and the same exact contact destinations require review
in the Automation preview. The [local server setup](../../LOCAL-SERVER-SECURITY.md#whatsapp-business-cloud-callback)
describes the environment, HTTPS gateway boundary and Lino status read. The
protocol follows [Meta's webhook overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/)
and [Graph webhook verification](https://developers.facebook.com/docs/graph-api/webhooks/getting-started).

## Reproduce with a disposable fixture

```sh
python3 -B experiments/issue-56/whatsapp-webhook-parent.py
node --test --test-concurrency=1 js/tests/whatsapp-webhook.test.js
RUN_BROWSER_E2E=1 npm run test:e2e:whatsapp-webhook
```

The test fixture uses synthetic app credentials and signed payloads on an
isolated loopback server. The published parent fails the handshake and event
checks. The corrected checks cover both Lino encodings, exact Unicode,
durable readback, duplicate and conflicting replays, a local hard delete,
status events and recovery after an interrupted request. Focused checks passed
on Node (50), Deno (25) and Bun (25), with two additional TLS and plain HTTP
origin checks. Chromium and WebKit verify
Connections, the signed turn in Chat, three review destinations at phone
width, one failed status refresh followed by recovery, and zero sends.
An independent Chromium browser session captured the three states below and
observed no runtime exceptions or requests outside the disposable fixture.

The fixture verifies the server and browser behavior. Meta account
registration, a real provider delivery and complete history coverage still
require verification. QA02, QA04 and QA06 stay open.

![Published parent with archive import only](../../screenshots/issue-56-whatsapp-webhook/before.png)
![Connections shows the signed event and two saved messages](../../screenshots/issue-56-whatsapp-webhook/after.png)
![Phone-width answer review shows all three destinations](../../screenshots/issue-56-whatsapp-webhook/after-phone.png)

[Evidence archive](data/whatsapp-signed-webhook.tar.gz) and [SHA-256 manifest](data/whatsapp-signed-webhook.tar.sha256.json).

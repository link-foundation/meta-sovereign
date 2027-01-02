# Portable replies over existing text channels

Issue 100 asks for communication between app users over the message transports they already share. The shared Chat and Operator text composer now offers **Send with app reply ID** on the Send context menu. A regular send stays unchanged. Choose Reply on an app message and send with the same option to reference the original. The receiving client can show and jump to the quoted message even if the channel has no native reply metadata.

## Design choices and sources

- [RFC 5322 §3.6.4](https://www.rfc-editor.org/rfc/rfc5322#section-3.6.4) describes unique message identifiers and parent references for mail. Our existing mail composer and parser already handle these headers. Header-only extensions would leave ordinary chat providers out, so we carry an independent reference in the text while keeping the provider headers.
- [Matrix JS SDK at the project's pinned revision](https://github.com/matrix-org/matrix-js-sdk/blob/d0e8162a6b2c10fe44f1a8a9a03354c28aad1488/src/models/room.ts#L2718) uses a transaction identifier to reconcile delivery. [Chat References](../../../../../../docs/CHAT-REFERENCES.md) compares Telegram, Signal and Matrix sending and retry behavior. Preserve our existing queue, local client ID and provider retry rules. The new public ID is independent of all three. Matrix-specific event relations alone would require a Matrix endpoint.
- Reuse the shared Telegram-style Send menu, quote bar, jump behavior and T3-inspired subdued metadata styling. The portable extension needs no extra service, account or library. This is an original text format.

## Version 1 interoperability

Send the ordinary nonempty body, a blank line, then one ASCII line. Use 20 lowercase hexadecimal digits from ten random bytes per ID. The optional reply field names the immediate parent. The longest footer is 66 characters. Receivers accept LF or CRLF and trailing whitespace.

```text
Yes, Tuesday works.

[meta-sovereign/1 1133557799aabbccddee reply aabbccddeeff00112233]
```

The suffix is generated once before queueing. Reload and retry preserve it. Discard into an empty draft recovers the original text. Only visible messages in the same source and chat can supply a quote. Duplicate IDs are ambiguous. A native target takes precedence, with a fallback for unresolved email references. The marker makes no identity or delivery claim and cannot run commands, initiate requests, or route messages. Recipients and providers can see and copy the IDs. No additional confidentiality is implied.

A provider can rewrite the text, add a signature, truncate the footer, impose length limits or return only HTML. The receiver leaves unsupported versions and unrecognized content in the original renderer. Outside loaded history the app shows the short reference without inventing a target. Files, edits and bot buttons keep their provider behavior.

Focused verification uses synthetic MIME messages, interrupted outbox fixtures and reply parsing in `js/tests/app-message.test.js` and `js/tests/message-parts.test.js`. No live account is required.

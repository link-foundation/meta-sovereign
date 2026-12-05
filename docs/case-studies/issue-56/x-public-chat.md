# Public X history and private delivery

The X API supplies `conversation_id` for public mentions and `dm_conversation_id` for private messages. Both may contain a single numeric ID. The earlier adapter used those numbers as the same Chat address and the browser sender treated them as private targets. A configured connection target could also override the conversation or participant named in the confirmed draft. [Pinned X DM and post schemas](https://github.com/xdevplatform/xdk-typescript/blob/1feabf569e3be7c83cf825dacb11e6733de2f47a/src/schemas.ts)

Live public mentions now use a `post:` thread address. The shared sender checks stored raw provider records to recognize earlier numeric public addresses. Direct API and browser sends refuse public addresses before transport or navigation. The confirmed draft address takes priority over saved connection defaults. Private numeric groups and paired direct conversations keep their send path. Historical numeric rows need the original provider metadata for classification.

Chat and Operator display public history as read-only, with a public thread subtitle and a localized notice. The standard private composer stays available for direct conversations.

## Reproduction and verification

On parent `35aa7e19`, open the earlier numeric mention using the isolated fixture with the parent web bundle. Chat displayed a private message composer even though the fixture row is a public post. The first three routing tests reproduce public and private address overlap, a public address dispatching through the API, and an older numeric mention reaching the shared sender. A fourth failing check demonstrates that a configured destination overrides an explicitly confirmed draft.

```sh
node --test --test-concurrency=1 js/tests/x-chat-targets.test.js
RUN_BROWSER_E2E=1 X_PUBLIC_CHAT_SCREENSHOTS=docs/screenshots/issue-56-x-public-chat node experiments/issue-56/x-public-chat-browser.mjs
```

Node and Deno passed 88 focused checks each. The native Chromium and WebKit fixtures verify a current public thread, a historical numeric mention and a private direct conversation, with zero sends and zero page exceptions. Playwright MCP independently verified both public notices and the private composer at phone width. The MCP fixture recorded zero sends, zero page exceptions and a missing favicon. The repository test runs in the hosted provider browser group.

[Raw test and browser logs](evidence/x-public-chat.tar.gz) · [SHA-256 manifest](evidence/x-public-chat.tar.sha256.json)

![Earlier numeric public mention with a private composer](../../screenshots/issue-56-x-public-chat/before-phone.png)

![Numeric public mention shows read-only history](../../screenshots/issue-56-x-public-chat/after-phone.png)

The full authenticated X send path and QA20 remain open.

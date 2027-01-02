# Core issues and verification

All four issues belong to [the same pull request](https://github.com/link-foundation/meta-sovereign/pull/106).
Numbers in the second column refer to the [requirement inventory](README.md).
Test filenames are relative to [js/tests](../../../../../../js/tests/).

| Published issue | Clauses | Implementation and evidence |
| --- | --- | --- |
| [107 · Appearance](https://github.com/link-foundation/meta-sovereign/issues/107) | 01–04, 11–12 | [Preset research](skins.md), shared settings and bounded overrides. See appearance.test.js and ui-defaults.test.js, the [original settings](before.png), [Vasya settings](after.png) and [narrow screen](phone.png). |
| [108 · Workspace editing](https://github.com/link-foundation/meta-sovereign/issues/108) | 13–17 | [Block groups](layout.md), [live inspection](inspector.md), [instructions](instructions.md) and corresponding workspace-layout, workspace-inspector and workspace-instructions tests. The Chromium scenario moves the directory, picks a heading, changes its padding, reloads and resets both. |
| [109 · People and agents](https://github.com/link-foundation/meta-sovereign/issues/109) | 05–10, 20 | [Chat tree](tree.md), [portable replies](protocol.md), [agent boundary](agents.md) and [discussion](discussion.md). See chat-tree, app-message, message-parts, workspace-agents and discussion tests. Compare [the directory](tree.png) and [the audience preview](discussion.png). |
| [110 · Tools](https://github.com/link-foundation/meta-sovereign/issues/110) | 18–19 | [Editor](editor.md) and [terminal](terminal.md). See workspace-editor, workspace-terminal, desktop-terminal, desktop-packaging and build-pages tests. Compare [the command](terminal.png) with [the file](editor.png). |
| [100 · Integration](https://github.com/link-foundation/meta-sovereign/issues/100) | 21–25 | Original sources, public references, initial issue and pull snapshots, twelve parallel research and implementation assignments, this inventory and the [workspace guide](../../../../../../docs/features/workspace.md). The Google share link required a traffic challenge. No conclusions rely on it. |

## Reproduce the interaction checks

Use the isolated [fixture](../../../../../../experiments/issue-100/workspace-fixture.mjs)
with `node experiments/issue-100/workspace-fixture.mjs` and open the printed
address with `/#chat`. It has three synthetic Telegram conversations, a
synthetic email, a local send stub and a deterministic Agent Commander
substitute. Do not configure live accounts. The automated
[Chromium scenario](../../../../../../js/tests/helpers/e2e-workspace.mjs)
starts and closes its own instance.

At 1360 × 850 in Chromium, the light Vasya preset produced 6/10/6/12 px
bubble padding in top/right/bottom/left order, a 14.5 px font, 20.3 px line
height, 65% maximum width and a white bubble. Rows had 8 px horizontal
padding, the conversation gap was 8 px and the sidebar used RGB 253/251/250.
The mobile check used 390 × 820. These measurements cover the named surfaces.
Our controls, icons and navigation keep the app's own structure.

Type an unsent note, expand and collapse a provider, then discuss the chat
with an agent. Check the exact preview, send to the fake CLI on POSIX and
return to the unsent note. Repeat with Support, edit the excerpt, and check
the confirmed recipient and redacted text. The automation also requests a
gap change from the fake CLI and verifies that it takes effect only after
approval. It deliberately aborts the first terminal load, retries, writes
a file, opens it in Monaco, appends a second line and reloads the page.
The native PTY smoke test uses a fixed command. Browser tests do not launch
a desktop window or contact a live messaging or model provider.

The reusable component request is [Link Foundation UI 362](https://github.com/link-foundation/ui/issues/362)
with [the proposed contract](ui.md). [Agent Commander 165](https://github.com/link-assistant/agent-commander/issues/165)
covers durable turn lookup. Neither request is a runtime dependency.

In [Operator](operator.png), the fixture's unread email opens as a conversation
with the same measured bubble padding as Chat. The scenario chooses **Send with
app reply ID** and verifies the destination address, body, versioned reference,
send receipt and continued presence of the card.

### WebKit agent delivery

In the workspace scenario, open the agent discussion and send the preview.
With the page's no-referrer policy, WebKit sent an opaque Origin and the
loopback server [refused the POST](webkit-before.png) with HTTP 403. The
request now sets a same-origin referrer policy, stays in same-origin mode
and rejects redirects. The server still rejects opaque origins. The same
scenario now receives HTTP 200 and [shows the reply](webkit-after.png).
Set `CI_BROWSER_DEBUG=1` for status and origin classification without
printing request bodies.

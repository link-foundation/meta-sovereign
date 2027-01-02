# Talking to an agent in the messaging workspace

Issue [100](https://github.com/link-foundation/meta-sovereign/issues/100) asks for
a shared interface for people and agents, a way to discuss a chat and a route to
propose UI changes. A provider command can read files and incur charges. Sending
chat history through the general message queue would implicitly reuse its
retries, and switching a CLI in a continuing thread could disclose earlier turns
to another provider. Both effects need explicit boundaries.

## Source comparison

- [T3 Code](https://github.com/pingdotgg/t3code/tree/08a463e29976617134de01e9341f898bc881d0eb)
  uses separately installed, authenticated local agents. Its
  [chat view](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ChatView.tsx)
  separates pending work, thread creation and composer drafts. The shared
  dialog keeps those states independent and applies the app's theme tokens.
- [OpenCode agent profiles](https://github.com/anomalyco/opencode/blob/5587ac380d8d590c2fa9ea99a008b441123be5cf/services/site/src/docs/content/agents.mdx)
  distinguish model selection and permissions. The browser can select a tool
  and optional model. Server policy fixes read-only mode for every request.
- [Telegram Web A message metadata](https://github.com/Ajaxy/telegram-tt/blob/6002824b6532f3d913997ce496d9ab5f9b86bc22/src/components/middle/message/MessageMeta.scss)
  keeps outgoing status with the message. A pending agent turn stays visible
  above an editable draft. A lost response restores the prompt and reports
  uncertainty because Commander does not supply a durable send receipt here.
- [Agent Commander 0.31.0](https://github.com/link-assistant/agent-commander/blob/cf6040b2f2d05baa561b4380c31643d4655269f9/js/README.md)
  provides a local command, prompt files, read-only policies and deadlines.
  The [result contract](https://github.com/link-assistant/agent-commander/blob/cf6040b2f2d05baa561b4380c31643d4655269f9/js/src/run-result.mjs)
  distinguishes settled output, failure and no work. A successful process
  alone cannot establish a reply. Only settled assistant text reaches the UI.
  No external implementation was copied.

## Enable and use

The JavaScript server defaults to disabled. Install Agent Commander and sign in
to each desired native CLI separately. Start the app with its local UI enabled
and set the following server environment variables.

| Variable | Value |
| --- | --- |
| `MS_AGENT_COMMANDER` | Absolute executable path to `start-agent` |
| `MS_AGENT_WORKSPACE` | Absolute path to a trusted project directory |
| `MS_AGENT_TOOLS` | Comma-separated subset of `codex,claude,opencode`. Default is `codex`. |

Open the local app on loopback. Select a tool and optionally enter a model ID.
Check the draft before sending. Each follow-up sends the current question and
the completed turns in that thread to the same tool and model. New thread
starts with no prior conversation. Discussion opens a separate editable draft.
The same endpoint accepts a request for a UI proposal. Reviewing and applying
a proposal are separate actions in the UI.

Configuration reads verify the launcher path and workspace, without starting
agents, checking subscriptions or probing individual authentication. The bridge
requires a same-origin Lino POST, an actual loopback connection and a local
non-cloud UI. Keep this server private and avoid reverse proxies. Only use
trusted CLI installations and workspaces. Native read-only policy can allow
reading private files and contacting providers. It does not isolate credentials,
native configuration, extensions or provider logs. Credentials should come
from the CLI's local sign-in because the server restricts inherited variables.

## Limits and verification

One launch runs per server process. Follow-ups use bounded text replay (32,000
characters including history), with no implicit resumption, automatic retries
or background outbox. The app keeps threads in memory for the mounted workspace.
The dialog can be reopened during a run. Reloading or leaving the unlocked app
can discard that state without stopping a process. Native CLI transcripts may
persist separately. Hosted, remote, browser-only and Rust servers do not provide
this bridge. Native permission prompts, streaming progress, durable session
receipts, cancellation and tool-changing handoffs remain outside this adapter.
The request for a durable turn identifier and lookup after transport loss is
tracked in [Agent Commander 165](https://github.com/link-assistant/agent-commander/issues/165).
The local adapter reports uncertain delivery and leaves retry to the user.

Focused validation uses `node --test --test-concurrency=1 js/tests/workspace-agents.test.js`.
The tests cover local admission, malformed requests, constrained launch flags,
private prompt cleanup on success and failure, no-work responses, draft recovery
and a Lino round trip with a temporary fake executable. No provider was contacted.

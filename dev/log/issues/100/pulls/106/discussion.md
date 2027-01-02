# Discussion of an existing chat

Issue 100 asks for a way to discuss a conversation with a person, support operator or agent. Chat and Operator already render the same conversation header. The old overflow menu disappeared whenever Telegram export was unavailable. Its new discussion action has an independent capability check. Export retains its own guard.

## Interaction and evidence

The [Telegram Web A draft timer](https://github.com/Ajaxy/telegram-tt/blob/f67a40879a7d78c2683ec5a296cf55bc22417d56/src/config.ts#L170) defers draft synchronization for ten seconds. Replacing a composer with temporary context risks overwriting unsynchronized work. This implementation keeps a separate, ephemeral question in a modal. Closing it discards that question. The underlying conversation and recipient drafts stay untouched. [T3 Code sidebar controls](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ui/sidebar.tsx) illustrate reusable presentation and state. We reuse the existing overflow button, theme and form styles, with native dialog focus containment. No upstream code is included.

1. Choose **More → Discuss this chat**. The source title is local. No recipient is preselected. Existing personal chats across providers can include support contacts. The picker excludes the source, known bots, deleted identities, public X threads and recording-only HH conversations. It caps the result list and provides search for larger directories.
2. Type a question. Only explicit choices append the source name and local route (including its identifier) or a bounded quote from the last displayed message. The snapshot stays stable as new messages arrive. The local route can only be resolved in a workspace with the matching provider and conversation. Review the resulting text before proceeding. Provider formatting and identity metadata still apply.
3. A person receives a separate outbox item. The confirmation links to the destination for delivery status and recovery. Operator stays on its card. Unknown provider restrictions remain subject to the normal send result. No support account is provisioned automatically.
4. Choosing the agent transfers the preview to the workspace agent composer for review. The user still needs a configured agent and must explicitly submit the draft there.

Focused validation with `node --test --test-concurrency=1 js/tests/discussion.test.js` covers exclusion rules, optional sharing, quote bounds, frozen context and destination-only queue fields. Browser verification should check both shared headers, agent handoff and the recipient link using fixture data.

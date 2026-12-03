# HeadHunter unread rejection sweep

HH10 includes a standalone inactive-window sweep for unread rejections. An
ordinary notice pass also opens unread conversations that are not rejections,
and it may visit the selected conversation to check for an acknowledgement.
Opening a conversation can change its unread state, so filtering the results
after the visits cannot implement this feature.

Enable notice policies in the shared Automation, Chat or Operator controls,
then select **Only unread HeadHunter rejections** and confirm the read effects.
The CLI equivalent is:

```sh
meta-sovereign answers browser unread --source=hh --confirm=true --notice-replies=true --rejections-only=true
```

The scanner only queues incoming unread conversations with a recognizable
rejection preview. It rechecks each preview at the native open boundary, then
verifies the latest pending turn against complete restored history before a
policy can send. The configured rejection policy may ask for a reason once.
The existing notice defaults, per-chat overrides, manual replies, owner drafts,
closed chats, durable reservations and provider receipt rules apply. Candidate
coverage and restoration are reported independently. A list preview can be
ambiguous or truncated, so the count covers observed candidates.

## Reproduction and verification

- The focused notice regressions fail on the published parent when an
  unadmitted scope starts and the general pass sends an acknowledgement.
  They pass with the new admission and scope guard.
- The existing unread notice Chromium group uses a routed native fixture with
  two unread chats. The standalone action opens only the rejection, verifies
  one provider reply, leaves the other counter set and restores the original
  browser view and draft. Reload recovers the receipt without issuing a reply.
- Foreground CLI and both Lino encodings recover the candidate scope and
  provider receipt. An independent Playwright MCP check exercised the
  built UI against a counted, isolated sender.
- [Chromium screenshot](../../screenshots/issue-56-unread-rejections/rejection-sweep.png)

Authenticated provider acceptance and the remaining work in HH10 and QA17
are open in the [requirement inventory](reference-feature-inventory.md).

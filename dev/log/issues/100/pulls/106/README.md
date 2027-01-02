# Issue 100 · One workspace for people and agents

[Original request](issue.json) · [Initial PR record](pull.json) · [Core issues](core-issues.md) · [Product vision](../../../../../../docs/PRODUCT-VISION.md)

A support operator receives a customer email, asks an agent about one paragraph,
then asks a colleague to check the draft. The operator might want the mailbox
on the left, chats in a folder tree and a terminal below. The important question at
each step is **who will get the next message and what will they see?** A skin,
a pane move or a change of view must never change that answer.

The design recommendation is to share the conversation, draft and delivery
model across views. Store how to display it separately. Treat a request for
help as a distinct conversation with an explicit destination and a preview of
the selected context. Give the visual inspector and typed instructions the
same limited vocabulary of reversible presentation changes.

## Evidence and scope

On 2027-01-02 we recorded the public [issue](https://github.com/link-foundation/meta-sovereign/issues/100)
and [draft PR](https://github.com/link-foundation/meta-sovereign/pull/106)
with `gh issue view 100 --json` and `gh pr view 106 --json` using the fields
in each snapshot. The request was opened on 2026-12-27, had no comments at
capture and named both product goals and the task of drafting core issues.
The PR snapshot identifies the starting revision
`355d6c6cb46cd2a5088e4e8c337ae5c16019a8be`. Its boilerplate describes
the initial state only. The inventory below specifies outcomes and checks.
Use the [core issues](core-issues.md) and implementation evidence for delivery
status. A plan, library capability or upstream request alone does not establish
product support.

Three constraints at that revision explain why adding separate app screens or
importing a theme wholesale would leave much of the request unresolved.

1. [Appearance](../../../../../../js/src/web/appearance.js) reads stored mode
   and skin independently and falls back to shared
   [configuration defaults](../../../../../../js/src/configuration/ui-defaults.js).
   Existing skin IDs include `t3`, `telegram`, `whatsapp` and `signal`.
   A destructive preset switch could overwrite the user's preferred light/dark
   behavior or mask a deployment default. A visible reset must distinguish
   removing an override from choosing a particular value.
2. The [mail matrix](../../../../../../docs/features/email.md) already lists
   API adapters, local mail protocols and file imports. Their capabilities
   differ even when their messages look alike. A single chat composer needs
   the selected route, account and recipient set before enabling Send.
   A transcript imported from a file alone provides no sending authority.
3. The [shared interaction contract](../../../../../../docs/CHAT-REFERENCES.md)
   pairs T3 Code's searchable role-based appearance settings at `08a463e`
   with Telegram Web A's explicit selection and message focus at `6002824`,
   local pending messages and viewport-based rendering at `f67a408`.
   Remounting a new chat engine per layout would duplicate these obligations.
   Keep temporary menu targeting separate from persistent full-row selection.
   Remeasure composer clearance after font or pane changes and preserve a
   reader's scroll anchor. Operator keeps its card until Done. Next postpones
   without marking messages read.

## Requirement inventory and solution plan

The numbers here identify clauses in the request, independent of tracker IDs.
Each row proposes a change and an observable acceptance check. Where an
upstream capability is uncertain, the check comes before enabling the action.

| ID | Requested outcome | Approach and next check |
| --- | --- | --- |
| 01 | Learn the best interactions from [vasyaapp](https://github.com/suenot/vasyaapp) and beyond | Inventory representative screens, navigation, conversation context and recovery. Compare a repeatable task in Chat and Operator against the pinned Telegram baseline. Record rejected patterns and reasons. |
| 02 | Add a vasyaapp skin with matching spacing and colors | Measure source surfaces, control padding, margins and palette at a recorded viewport. Map them to local roles and compare the same fixture in both apps. Document accessibility adjustments and unmeasured values before claiming visual parity. |
| 03 | Preserve existing presets and default behavior | Extend the choice registry. Load each old saved ID, a deployment default and an unknown ID. Verify migration, restart and reset without loss of mode or drafts. |
| 04 | Configure padding, margins, fonts and color scheme separately | Give each dimension its own override and reset. Change only one at a time, inspect computed styles and recheck contrast, focus, zoom and composer clearance. |
| 05 | Combine people and agents across protocols | Show account, participant type and destination in a common directory and composer. Route through a capability-aware adapter. Switch between identically named people and agents and verify draft isolation. |
| 06 | Present email as chat | Use provider thread IDs plus message and reply headers. Preserve subject, recipients, attachments and quoted bodies. Test reply versus reply-all, unrelated matching subjects and an import-only mailbox. |
| 07 | Use ordinary provider messages as transport between app users | Start with [opt-in readable text](protocol.md) and versioned optional reply metadata. Prefer native IDs. Test a plain recipient, stripped metadata, duplicate references and unknown versions. Treat all inbound content as untrusted data. |
| 08 | Make the [infinite-depth prototype](https://github.com/linksplatform/InfiniteDepthTreeWebUIPrototype) a functional chat view | Project [provider, kind and nested folder tags](tree.md) into a collapsible directory with a flat alternative. Test deep paths, keyboard navigation, search and returning to the same selected chat. |
| 09 | Combine basic T3 Code and OpenCode workflows | Compare session selection, provider/model controls, prompt entry, progress, cancellation and output review against adapter capabilities. Verify failed or unsupported actions remain visible and recoverable. |
| 10 | Integrate [agent-commander](https://github.com/link-assistant/agent-commander) and report gaps | Map supported session operations to the shared UI and record reproducible missing contracts upstream. Reconcile a reconnect before offering retry. Require confirmation for consequential tools and distinguish dispatch from completion. |
| 11 | Add T3 Code and OpenCode settings and skins | Start from the existing T3 choice, compare current roles and add independent alternatives without silently redefining stored choices. Check a preview and round trip for each. |
| 12 | Consider Codex, Claude Code and other T3 presets where present | Inspect the pinned theme registry for named palettes separately from agent/provider names. Record provenance. Label original approximations clearly and test selection without changing the active agent. |
| 13 | Reconfigure the layout like [bb](https://github.com/get-bb/bb) | Register blocks by stable IDs with allowed placements. Offer add, remove, move, resize, restore and a keyboard equivalent. Recover from a missing block, a narrow screen and a saved layout that hid Settings. |
| 14 | Use [Link Foundation UI](https://github.com/link-foundation/ui) fully | Compare installed exports with requirements before introducing wrappers. Reuse primitives for the same behavior on every surface. Test shared focus, disabled states and theme inheritance. |
| 15 | Request reusable features upstream while providing local solutions | Separate [generic contracts](ui.md) from provider rules. Provide minimal examples and acceptance checks for each gap. Keep a local adapter and rerun its contract checks against a released replacement before removing it. |
| 16 | Visually edit the running UI globally and locally | Provide an inspect mode with a breadcrumb from workspace through panel, box, component and element. Preview inherited and overridden values live. Test sibling isolation, cancel, undo, reload and reset at each scope. |
| 17 | Also edit by instructing an agent | Turn instructions into a proposal over the same allowlisted properties. Show target, old and new values. Reject unknown paths and stale revisions. Compare an accepted edit with the identical manual edit and undo both. |
| 18 | Provide a configurable VS Code-like terminal out of the box | Supply a [terminal panel](terminal.md) with an authorized session backend. Test shell availability, keyboard focus, resize, exit and disconnect. Show an unavailable state where no backend exists. Never execute a message as a command. |
| 19 | Provide Monaco editors out of the box | Bundle assets and workers for supported hosts, load on demand, retain document identity across moves and release closed models. Verify offline loading, dirty-close protection and a usable fallback where unsupported. |
| 20 | Discuss a chat with agents or human support | Prepare a [separate question](discussion.md) with optional source link or quote. Preview and redact before explicit send. Verify cancellation, independent drafts, source access loss and no automatic copy of future messages. |
| 21 | Use clean-room implementation throughout | Record observable behavior and measurements with source revisions. Author original controls, layouts and fixtures. Review dependency licenses independently of behavioral research. Exclude upstream implementation and artwork from the evidence. |
| 22 | Update the vision and start with core UI issues | Tie the product rules to actionable [core issues](core-issues.md), dependencies and acceptance tests. Distinguish a drafted request from a published issue with a URL. |
| 23 | Study the linked idea and check existing solutions online | Compare the primary sources below and document retrieval limits. Evaluate the combined workflow with a task-based comparison before making a novelty claim. |
| 24 | Collect evidence, analyze every clause and plan solutions in the requested directory | Keep the two snapshots, this inventory, the tracker and topic notes together under `dev/log/issues/100/pulls/106`. Check local links and compare the inventory against the original issue body. |
| 25 | Bulk draft using up to 12 parallel low-effort GPT 6.3 Astra agents, in one session and PR | Divide research and implementation by topic with one integration owner. Reconcile shared files, run focused checks and record actual tooling or model limitations in the delivery report. Keep broader matrices in CI. |

## Prior work and library decisions

Public sources reviewed on 2027-01-02. These comparisons inform the design.
Dependency adoption needs a separate compatibility review. The [manifest](../../../../../../package.json) already
uses React and Link Foundation's UI components, React bindings and store.
Prefer an existing primitive where the extra library would only replicate it.

- **Editing the editor.** [GNU Emacs Customize](https://www.gnu.org/software/emacs/manual/html_node/emacs/Easy-Customization.html)
  exposes grouped, persistent variables and text faces.
  [VS Code custom layout](https://code.visualstudio.com/docs/configure/custom-layout)
  persists view arrangements and offers a reset command. These establish
  precedents for discoverable customization and recovery. Keep a reset command
  accessible even when the affected view is hidden.
- **Visual composition.** [Puck](https://puckeditor.com/docs) maps fields to
  React props, supports nested layouts, permissions and migrations. It fits
  registered components. Arbitrary live controls still need an application
  mapping, especially virtual rows that are recycled on scroll. Identify a
  message style by role instead of a transient row index. Keep a local inspector
  for those roles and assess Puck for larger authored layouts.
- **Panel management.** [Dockview](https://dockview.dev/) covers tabs, groups,
  drag and drop, floating panels and popouts. A registry with ordered slots is
  enough for in-window movement. Pilot docking when independent groups are
  needed and check that moving a panel never opens a second provider session.
- **Hierarchy.** [React Arborist](https://react-arborist.netlify.app/) shows
  customizable styling and variable row height. A useful candidate for a
  directory, it cannot infer missing conversation ancestry. Keep the graph
  projection independent of the renderer and compare focus and row measurement
  with the existing bounded list before adoption.
- **Mail.** [RFC 5322 §3.6.4](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.6.4)
  defines message identities and reply references. [Gmail's threading guide](https://developers.google.com/gmail/api/guides/threads)
  also requires a target thread ID and matching subject to add a message to a
  thread. A subject-only grouping heuristic can put a private reply in the
  wrong conversation. Keep unresolved links explicit.
- **Developer tools.** [xterm.js](https://xtermjs.org/) supplies browser terminal
  rendering and input. A host must still own the process and session lifecycle.
  [Monaco's FAQ](https://github.com/microsoft/monaco-editor#faq) describes worker
  requirements, limitations on file URLs and lack of mobile browser support.
  Check each host's asset paths before advertising availability. A basic
  editable text fallback should protect unsaved work if initialization fails.

The [Google AI Mode study](https://share.google/aimode/t0Py9GFFyni8SxRkY)
returned a Google Search redirect page in a direct HTTP fetch (status 200).
The browser encountered a traffic challenge. Neither request exposed readable study text. We cannot attribute findings to
it from that response. Existing examples establish individual capabilities.
Whether combining them improves real conversations remains an empirical
question.

## Integration checks in dependency order

1. **Freeze the baseline.** In an isolated fixture save an old skin, a draft
   and an incoming unread marker. Load with no new overrides. Validate the
   same resolved defaults, draft text and unread boundary in Chat and Operator.
2. **Change presentation.** Move a pane, increase one margin and edit a single
   component via the inspector and typed proposal. Measure only the intended
   change, ensure keyboard recovery and revert. Exercise stale and malformed
   saved configuration without losing chat state.
3. **Change projections.** Select a mailbox in the flat directory, switch to
   the directory tree and reopen the same chat. Follow a reference to a
   message outside the current window.
   An unsuccessful jump retains the unread entry. A successful jump highlights
   the actual message without modifying persistent selection.
4. **Cross an audience boundary.** Ask an agent about a redacted excerpt, then
   prepare a separate note to a colleague. Verify the recipient and payload
   for each, cancel one and check that the customer's draft is unchanged.
   Simulate lost acknowledgement on the other. Preserve an uncertain outcome
   until reconciliation, reusing a send key only where retries are safe.
5. **Open tools and recover.** Move an editor with unsaved content beside
   a terminal, disconnect the host and restore the default layout. No tool
   should execute from incoming content or be reported as running without
   confirmation. Keep diagnostics distinct from provider recovery.
6. **Evaluate the idea.** Compare the opening support task in the default
   layout and a customized one using the same synthetic data. Record wrong
   recipients, extra context shared, lost drafts, steps to restore the view
   and time to resume. Any unintended disclosure or lost draft blocks
   acceptance regardless of speed. These checks describe a proposed
   evaluation. No user study results are available.

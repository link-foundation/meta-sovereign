# Typed workspace changes

[Issue 100](https://github.com/link-foundation/meta-sovereign/issues/100)
asks for agent instructions alongside direct visual editing. A user may want
a smaller gap globally, different padding on a selected component, and a
reordered directory in one request. Those changes must use the same keys and
limits as manual edits, leave unrelated preferences alone, and remain possible
when the user has no agent installed.

## Comparison and design

The [pinned T3 Code appearance panel](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/settings/AppearanceSettingsPanel.tsx)
groups settings with individual resets and has a preview for panel animation.
This editor uses per-property resets and an explicit list of proposed commands.
A user reviews scope and values before applying. For a live visual comparison,
the adjacent inspector is still the direct editing path.

[fast-json-patch](https://github.com/Starcounter-Jack/JSON-Patch#readme)
offers validation and optional nonmutating application of JSON Patch. It could
help a future exchange format for entire documents. The workspace still needs
its own required-block rules, style ranges and inspector scope. A small command
vocabulary avoids general document paths, remains editable without an agent,
and reuses the workspace validators. No source was copied.

## Walkthrough

1. Open **Customize with instructions**. Try `theme dark`, `gap 4px` and
   `move chat.conversation before chat.side` on separate lines. The command
   reference reflects named blocks, presets and available style options.
2. For scoped changes select a target in the inspector. Use
   `selected padding 8px` or `selected padding reset`. The target comes from
   the inspector. Commands cannot specify selectors.
3. Choose **Preview changes**, then **Apply changes** or **Discard preview**.
   Editing the draft or switching modes invalidates the pending proposal.
   A changed target or layout requires a new preview for changes to that scope.
4. For natural language use **Find enabled agents**, explicitly choose an
   enabled tool and ask it for a preview. The app supplies the request and
   command reference. It does not append conversations, the selector or stored
   settings. The configured agent may itself use external providers and tools.
   The editor validates its reply as data. This boundary does not sandbox the
   agent process. Local mode never submits the draft to an agent.

## Limits and verification

A proposal accepts up to 24 commands and 4096 characters. Unknown commands,
out-of-range values, hidden required blocks and extraneous prose reject the
whole proposal before any write. Applying uses separate workspace setters.
There is no cross-store transaction or guarantee of persistence if browser
storage is disabled. The preview is textual. It cannot create arbitrary code,
scripts or executable widgets.

The focused run of
`node --test --test-concurrency=1 js/tests/workspace-instructions.test.js`
passed four tests for nonmutating previews, element scope and prompt privacy,
rejected replies and the initial local review state. Tests use synthetic inputs
and server-rendered markup. No live agent or messaging account was invoked.

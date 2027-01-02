# Live visual styling for issue 100

## Interaction and research

The issue asks for direct manipulation of elements, containers and reusable
components throughout the workspace. The
[pinned T3 appearance panel](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/settings/AppearanceSettingsPanel.tsx)
groups related controls and gives individual settings a reset action. The
[Chrome inspector](https://developer.chrome.com/docs/devtools/inspect-mode)
demonstrates transient hover highlighting and picking. The
[GrapesJS style manager](https://grapesjs.com/docs/modules/Style-manager.html)
organizes editable properties into sectors, useful for custom document builders.
Here the running React workspace owns controls and data. A small independent
picker avoids duplicating its component tree or reparenting live message rows.
All implementation is original.

## Implementation and tradeoffs

1. Activate Pick element and click, or focus an app control and press Enter.
   Capture events before app handlers. Escape cancels. Select an ancestor to
   move from an icon to its button or panel.
2. The local scope includes the view, structural path and repeated sibling
   position. A slot follows its position when a virtual list scrolls. It does
   not bind to the message or contact. A changed DOM hierarchy can invalidate
   a saved path. Component scope uses the tag and first stable class across
   views. Unclassed components match the entire tag. Global appearance
   preferences provide theme defaults separately.
3. Allow only bounded dimensions, font choices and opaque RGB colors.
   Revalidate saved data and instruction changes. Apply styles via an adopted
   stylesheet so React can replace nodes without losing edits. The editor and
   launcher are excluded from direct matches. CSS layout constraints still
   apply, for example gap requires a layout that supports it.
4. Reset a property, target or all inspector styles. Target and full resets can
   be undone before the next change. Storage failures retain the session and
   display a warning. Saved rules omit message text and account identifiers.

## Focused checks

Run `node --test --test-concurrency=1 js/tests/workspace-inspector.test.js`.
The four tests cover targeting, persistence and resets, malformed input and
event capture. Browser review should pick a navigation button without switching
views, change padding, reload, then reset. Check Escape and keyboard picking,
and verify an edit to a containing panel remains local to its view.

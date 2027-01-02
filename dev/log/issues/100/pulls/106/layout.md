# Live layout editing

Issue [100](https://github.com/link-foundation/meta-sovereign/issues/100)
asks for live visual and instruction-driven changes to the workspace, including
moving, removing and adding blocks. The shared catalogue in
`workspace-layout-model.js` exposes eight groups. It contains application
identifiers only, with no chat messages, credentials, raw HTML or executable
preferences.

## Reference comparison and choices

- [bb's sidebar at 8472354](https://github.com/get-bb/bb/blob/847235442a7e9b74685cd1d3a9deafe012a101b0/apps/app/src/components/layout/AppLayoutSidebar.tsx)
  distinguishes compact navigation, route-specific sidebars, and resizing.
  That separation matters when a user hides a desktop panel and later opens
  the same workspace on a phone. Keep phone navigation and the active phone
  chat pane reachable. Resolve the current route independently of which
  shortcuts are visible.
- [T3 Code sidebar](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ui/sidebar.tsx)
  and [appearance preferences](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/settings/AppearanceSettingsPanel.tsx)
  informed the grouped controls, one shared catalogue, and resets. Follow
  [the repository's Telegram comparisons](../../../../../../docs/CHAT-REFERENCES.md)
  by keeping chat list identity, message order and draft state independent
  of rearranging the surrounding controls.
- [Link Foundation UI layout and windowing](https://github.com/link-foundation/ui/tree/main/packages/ui-components#layout-and-windowing)
  offers split panes, tabs and docking. The existing React application owns
  the life cycle of chat, account and Operator components. Preserve that
  ownership and render reordered keyed children. The editor uses shared
  workspace tabs backed by Link Foundation's roving focus helper.
  A reusable keyed sortable list with required items, accessible remove/add,
  keyboard moves, and persisted order would also benefit other UI clients.
- [dnd kit](https://github.com/clauderic/dnd-kit) supports touch, pointer and
  keyboard sensors. Here every drag is confined to a short ordered list.
  Native drag and drop, explicit movement buttons for touch and keyboard,
  Alt + arrow shortcuts and a live status region cover the current scope
  without another dependency. No third-party implementation was copied.

## Scope and recovery

The editor controls desktop navigation and directory placement, the Operator
toolbar and card, navigation entries, header tools, directory controls,
Operator actions and settings cards. Moving the navigation or directory to the
other side flips its resizer. After customizing navigation the first four
visible items occupy the phone bar. Its original shortcuts return on reset.
Hiding the directory only takes effect with an open desktop conversation.
Required controls include the editor launcher, active view, connection state
and Operator completion. Conditional blocks remain subject to actual provider
availability and account state.

Add restores an existing block within its group. This catalogue does not
instantiate arbitrary plugins, duplicate stateful cards, or move controls
between unrelated React contexts. Layout changes are browser-local. A storage
failure leaves edits active in memory and reports that limitation. Reset
restores default order and visibility globally or by group. Saved widths and
theme choices are independent.

## Verification

Run `node --test --test-concurrency=1 js/tests/workspace-layout.test.js js/tests/web-shell.test.js`.
The focused checks cover malformed preferences, missing and future keys,
protected controls, alert slots, restoration, storage failure and reloading,
navigation order, divider side, compact overflow and default shell behavior.
For browser review, switch sides with a conversation open, resize, reorder a
header tool and a directory control, then reload and reset. Check that a
focused draft and the current Operator card survive the layout changes.

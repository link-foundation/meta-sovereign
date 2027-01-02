# A navigable tree for the Chat directory

Issue [100](https://github.com/link-foundation/meta-sovereign/issues/100) asks
for a functional alternate chat view inspired by the
[Infinite Depth Tree prototype](https://github.com/linksplatform/InfiniteDepthTreeWebUIPrototype/tree/236c3109c9707495c7e86399285ae7ab6df5bb52).
Its README describes projecting deep graphs, including self-references, into
trees. The demonstration uses nested text, focus, a query field and directional
navigation. It supplies no chat identity, synchronization model or provider
mutation contract. This implementation was written independently.

## Interaction and data

- Use the tree button beside Search to switch views. The existing flat list
  stays the default. Only the browser display preference is saved. A new
  search opens branches so earlier collapses cannot hide matches.
- Group the already filtered chats by provider and kind. When folder tags
  are available, split the first visible tag on slashes to represent paths
  of arbitrary depth. For example, a tag named Work/Clients/Design creates
  three branches. Additional tags remain visible on the original chat.
  This is a local projection. It never renames a folder or writes to a
  provider. Accounts without visible tags still get provider and kind levels.
- Branches display the number of matching chats already loaded. Activate a
  branch to fold or reopen it. Left folds or moves to the parent, Right opens
  or enters a branch, and Up, Down, Home and End move between visible rows.
  Native buttons expose expanded state and keep Tab and activation behavior.
  This follows the directional model in the
  [W3C tree view guidance](https://github.com/w3c/aria-practices/blob/main/content/patterns/treeview/treeview-pattern.html)
  with disclosure buttons inside the existing navigation landmark.
- Real chat buttons retain previews, unread state, selection and menus.
  Branches follow first appearance. Chats within a branch keep list order
  and oldest-first mode adds date branches. Reordering provider-wide pins
  stays in flat view because collapsing a branch can hide intermediate ranks.
  Arbitrary graph editing and cyclic provider relationships are outside this
  directory projection. No relationship is inferred from a participant name.

## Reference comparison and verification

[T3 Code sidebar](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ui/sidebar.tsx)
uses labeled controls and collapse states. Here the toggle uses the existing
control height, theme colors, and localized accessible name.
[Telegram Web A ChatList](https://github.com/Ajaxy/telegram-tt/blob/6002824b6532f3d913997ce496d9ab5f9b86bc22/src/components/left/main/ChatList.tsx)
separates ordered IDs from viewport IDs. We flatten visible branches with an
explicit stack and pass them to the same measured viewport, focus and prefetch
code as the flat list. [React Aria Tree](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria-components/src/Tree.tsx)
is an alternative for a standalone tree widget. A second collection and focus
manager would duplicate the existing chat viewport. A reusable flattened tree
adapter for the shared UI library could expose stable row keys, depth, parent
index and expansion state separately from application-specific grouping.

Run `node --test --test-concurrency=1 js/tests/chat-tree.test.js` for
reference identity, pin order, nested paths, single membership, folding and
keyboard targets. For browser verification, use a fixture with two providers,
fold a provider, search for a hidden chat, open it, reload, and switch back to
the list. Confirm that the selected conversation and pending preview survive.

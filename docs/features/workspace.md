# Workspace for people and agents

Open **Workspace** in the header or press **Ctrl+Shift+,**. Move the panel
to either side and adjust its width. The active conversation stays open.

## Appearance and layout

- **Appearance** and Settings share the same preferences. Choose a skin, then
  change the palette, font, padding, margins, gaps or colors independently.
  Reset an override to follow the preset. Reset appearance to follow deployment
  defaults. Existing theme and skin choices remain valid.
- In **Layout**, use the move buttons or drag a block within its group. Hide
  optional blocks and add them back. Reset a group to recover its default
  order. Essential controls, including access to the editor, stay available.
- In **Inspect**, choose **Pick element**, select an item on screen and use
  the ancestor list for a larger panel. Choose the element or matching
  components. Watch changes live. A local selection follows its position
  in the view, including when a list reuses that position for another row.
  Reset a property, a selection or all custom styles.
- **Customize with instructions** accepts local commands such as `skin vasyaapp`,
  `gap 4px` and `selected padding 6px`, one per line. Expand the command
  reference for the available blocks and bounds. Preview first, then apply
  or discard. Choosing an enabled agent sends the request and command reference
  to that tool. Its proposed changes require the same review.

## Messages and discussions

Switch between the chat list and tree near search. Expand a provider, chat
type and folders. A slash in the first folder tag creates a deeper level.
Left collapses a branch or returns to its parent. Right expands or enters it.
The view shares the existing chat selection, search and drafts.

Right-click **Send** and choose **Send with app reply ID** to include a
readable reference in text messages, including email. People using other
clients can see the footer. A matching reference can suggest a quote within
the same chat. It conveys no proof of identity or delivery. Imported archives
and other read-only sources retain their original restrictions.

In the conversation menu, choose **Discuss this chat**. Pick a different
personal conversation for a private question, or continue with an agent.
The link and excerpt are off initially. Edit the excerpt to remove sensitive
text and review the preview before sending. A local link only opens where
the recipient has access to the same chat. Check the destination conversation
for delivery. An agent draft has its own Send action.

## Enable Agent Commander

On a private loopback JS server, set `MS_AGENT_COMMANDER` to the absolute
path of the trusted Agent Commander `start-agent` executable and
`MS_AGENT_WORKSPACE` to the absolute directory it may read. Set
`MS_AGENT_TOOLS` to a comma-separated selection of `codex,claude,opencode`.
The default is `codex`. Configure provider sign-in locally before starting.
Keep the server off public proxies. Read-only tools can still access private
files and contact external providers that charge for use.

Open Agents, choose a tool and optionally a model. Threads and drafts
live in the open app. Follow-ups replay bounded conversation text. Reloading
can lose a thread while the command continues running. Check the provider
before repeating a request whose outcome is uncertain.

## Editor and terminal

**Editor** loads bundled Monaco on demand. Import, edit, save and download
text files. Browser workspace files use local site storage. Clearing site
data removes them. Export important work. **Terminal** shares those files.
Try `echo hello > notes.txt`, open the file in Editor, then run
`cat notes.txt`. Use `help` for available commands and the arrow keys for
history. Browser commands cannot start programs on your computer.

In the desktop app **Open desktop shell** opens a system folder picker.
Confirm a folder to start an interactive shell in a separate terminal window
with your user account's permissions. This session works with real files in
the selected directory. It does not synchronize browser files. Close the
terminal window to end the session.

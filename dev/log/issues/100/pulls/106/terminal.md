# Issue 100 · Integrated terminal

The request for a configurable terminal alongside Monaco has two distinct parts. A terminal emulator renders output, selections and scrollback. A shell interprets input and decides what files and processes it may access. Installing the emulator alone would leave a blank panel.

## Reference comparison

- The pinned [T3 Code terminal drawer](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/ThreadTerminalDrawer.tsx) derives terminal colors from the application and resolves terminal font size separately. This implementation follows those interactions using the application's CSS tokens, a size picker with a 14 px default and local preference storage. No reference implementation was copied.
- [xterm.js add-ons](https://xtermjs.org/docs/guides/using-addons/) document FitAddon for sizing the emulator to its host. The workspace uses a resize observer so panel resizing also updates terminal columns and rows. A single-line native command field provides touch keyboard support, selection, input method composition and a visible Run action.
- [xterm.js security guidance](https://xtermjs.org/docs/guides/security/) discusses the trust boundary around output and terminal access. File contents can contain escape sequences. The shell removes control codes from display while preserving original data when redirecting output to another file.
- [VS Code's integrated terminal](https://code.visualstudio.com/docs/terminal/basics) provides host shell sessions. The browser workspace covers local editor file operations and command history. It has no process launcher, OS shell, environment access, interactive programs or host filesystem access. The existing runner dependency on node-pty provides no authenticated browser terminal service.

## Behavior and verification

Open the terminal and enter `help`. Run `echo "first line" > sample.txt`, then `echo second >> sample.txt`. Open sample.txt in the editor, save an edit and run `cat sample.txt` in the terminal. Both tools use the same browser storage. The single greater-than operator replaces a file. A double greater-than appends. A storage failure displays an error. Up and Down navigate the last 100 commands of this session and restore the draft. Ctrl+C cancels an unselected command, Ctrl+L clears output, and Clear preserves history. Scrollback is limited to 3,000 rows, with 64,000 characters displayed per result.

Five focused tests in `js/tests/workspace-terminal.test.js` cover quoted paths and redirection, rejected commands without writes, storage errors, control characters and history. Browser integration additionally needs a resize, a theme change and a reopen to check that the saved terminal font size is retained.

On desktop, **Open desktop shell** asks the user to choose a directory in a native dialog. A separate sandboxed local window owns the interactive process through the [node-pty prebuilds](https://github.com/lydell/node-pty). The shell runs with the current user’s privileges. Commands and output only pass through this window. The main web view can request a picker but cannot specify a command or path. Navigation, a renderer crash or closing the window ends the session. Host files stay separate from browser workspace files.

The desktop terminal tests exercise folder consent, frame ownership, invalid sizes, input and session cleanup. Run `node experiments/issue-100/terminal-smoke.mjs` to check the native PTY with a fixed command.

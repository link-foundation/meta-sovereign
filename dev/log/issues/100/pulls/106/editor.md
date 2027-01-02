# Issue 100 · Monaco and workspace files

## Reference decisions

The [pinned T3 Code typography controls](https://github.com/pingdotgg/t3code/blob/08a463e29976617134de01e9341f898bc881d0eb/apps/web/src/components/settings/TypographySettings.tsx) separate code size from interface, prompt and terminal text and expose reset actions. The editor applies that behavior with its own local preferences. It follows app light or dark mode by default and offers explicit light, dark and high contrast choices, font size, wrapping, indentation, line numbers and minimap controls. Language belongs to the selected model. The language selector lists providers registered in this build.

[Monaco's model and URI design](https://github.com/microsoft/monaco-editor#concepts) supports independent file histories in one editor view. The editor assigns each open file a distinct in-memory URI, preserves view state on tab changes and disposes models on close. Save as creates a new model for the new name so extension detection runs again. The previous saved file remains in browser storage. The new model starts a new undo history.

## Scope and failure cases

The terminal and editor share an origin-local namespace with one storage key per file. File names may include relative paths. The app only loads text from files the user picks. Import accepts UTF-8 text up to 5 MiB, subject to available browser storage on save. Download exports the current buffer, including edits. Save writes a browser copy. It never writes back to the imported file. Browser storage can be cleared, is shared across accounts on the same origin and has quota limits. Keep independent copies of valuable files. Unsaved edits remain in memory and trigger a browser leave warning where supported.

Clean tabs follow changes from the terminal and storage events. A dirty tab keeps its text, marks the conflict and rejects a stale save. Save as preserves both versions. A deleted file remains available for recovery while open. Comparing the previous value before writing guards against observed changes. Web Storage cannot guarantee atomic compare-and-swap across independent browser windows. Shared remote editing would require a versioned server API and explicit workspace access controls.

## Verification

Four focused Node tests in `js/tests/workspace-editor.test.js` cover namespace boundaries, append, model reuse and disposal, conflicts, deletion, discard protection and a storage quota error. For browser integration, create `demo.js`, enter text and use Ctrl/Cmd+S. Read it with `cat demo.js` in the terminal. Edit again without saving, then replace the file from the terminal. Check that saving rejects the conflict and Save as preserves the edited text in a second file. Verify the original in the terminal. Change the code size and wrap setting, reopen the editor and reset its settings.

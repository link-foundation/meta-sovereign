# Verify a native Save when HeadHunter hides employer fields

Start CV Save observation with the existing HeadHunter workplace editor open.
Edit the description of a saved workplace whose linked employer hides the
location, website and industry controls. Click the native **Save workplace**
button. The isolated fixture saves record `123` and exports the new description
with the same employer metadata. At `bfe7756a`, the watcher refuses the Save
because its verification requires those fields to be visible in the editor.

The pinned HeadHunter watcher accepts a hidden-metadata record by matching its
visible fields in the saved CV export. This implementation also binds the Save
to the exact workplace record and prior exports taken when the form opened.
Every previously checked CV must contain one matching workplace and agree on
the exported location ID, website and industry IDs. After the owner saves, the
same hidden employer and exact saved fields must agree with the new export. The
export delta also checks that unrelated jobs are preserved. [Pinned verification behavior](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/hh-cv-editor.mjs#L370-L416)

The regression preserves the last verified snapshot when the website changes
in a later export. Cases without a unique pre-Save match and complete matching
metadata still require review. The watcher retains its existing read-only
behavior while the owner edits and saves. No new controls are required in CV
Sync, and the same verification runs through CLI and both Lino encodings.

Node, Deno and Bun each pass 58 focused checks. Chromium and WebKit verify
one Save, preserve its snapshot after a second Save produces a metadata
mismatch, and leave all navigation and clicks to the owner fixture. Independent
Playwright MCP confirms recovery at 390 pixels, one watcher attachment and
detachment, two native clicks and no browser page errors. [Run evidence](data/cv-hidden-employer.tar.gz) · [File hashes](data/cv-hidden-employer.tar.sha256.json)

```sh
node --test --test-name-pattern 'preserved exported metadata' js/tests/cv-workplace-identity.test.js
RUN_BROWSER_E2E=1 E2E_BROWSER=chromium npm run test:e2e:cv-hidden-employer
```

![The parent refused the native Save](../../screenshots/issue-56-cv-hidden-employer/before.png)

![The verified workplace snapshot is available after reload](../../screenshots/issue-56-cv-hidden-employer/after.png)

![Changed hidden website metadata leaves the earlier snapshot intact](../../screenshots/issue-56-cv-hidden-employer/mismatch.png)

Client-only IDs, cases with unavailable prior or current metadata and live
authenticated acceptance remain open under HH18.

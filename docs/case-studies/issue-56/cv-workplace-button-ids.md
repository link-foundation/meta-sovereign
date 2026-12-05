# Verify workplace creation from native Edit buttons

Start CV Save observation with the existing new-workplace form open. Enter the
final workplace details and click native **Save workplace**. In the routed
fixture, the workplace list shows Edit buttons with numeric record markers and
no links. At `85bb4c68`, the owner Save completes and the watcher reports it as
unconfirmed. The revised watcher identifies the new record and checks the exact
saved fields, CV membership and fresh exports before updating the snapshot.

The inert list reader accepts an explicit numeric `data-qa` value on a native
Edit button inside a workplace company card. It keeps the same-origin Edit
link path and refuses a link whose numeric marker conflicts with its URL. Each
marked card must have one usable Edit control. Hidden, disabled, missing,
duplicate, ambiguous and malformed controls leave the saved snapshot intact.
Scripts remain inert. Stop drains the readback and leaves the owner's tab open.
The shared watcher also serves the CLI and both Lino encodings.

```sh
CV_BUTTON_IDS_BEFORE=1 RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-buttons
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-buttons
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-buttons:webkit
```

Run the first command with the parser at `85bb4c68` and the current fixture.
Chromium reproduced one unconfirmed Save at that revision. Chromium and WebKit
now verify the same Save and refuse eight incomplete or conflicting lists.
Forty-two focused checks pass in Node, Deno and Bun. Independent Playwright MCP
at 390 pixels confirmed four UI languages, refusal after a mismatched Save,
reload without replay, and two observer attachments and detachments. The fixture
used no authenticated provider. [Run evidence](data/cv-workplace-button-ids.tar.gz)
· [File hashes](data/cv-workplace-button-ids.tar.sha256.json)

![The earlier watcher left the completed owner Save unconfirmed](../../screenshots/issue-56-cv-workplace-button-ids/before.png)

![The watcher confirms the new workplace and refreshed CV snapshot](../../screenshots/issue-56-cv-workplace-button-ids/after.png)

Lists that expose their IDs only after hydration, missing export data and live
authenticated acceptance remain open under HH18.

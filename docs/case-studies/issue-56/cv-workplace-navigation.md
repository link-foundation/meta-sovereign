# Verify workplace creation across owner navigation

The owned HeadHunter fixture renders the complete workplace list in its tab.
Separate list reads return a loading shell. Its native Add link opens a new
document and the owner Save returns to the list in another document. On
`795afe89`, both navigations and the fixture Save complete while the CV panel
reports zero verified saves.

The watcher transfers only the complete ID list observed during an unmodified,
trusted, same-tab Add link click. The handoff is one use, is bounded to 15
seconds, and targets the same experience path with a validated résumé context.
The new document must have the exact expected URL and list referrer and be
the result of a normal navigation. A later owner click in the source document
discards the pending handoff. The watcher requires fresh pre-Save exports
before accepting the editor, then proves one new ID against the exact saved
record and updated exports. It observes the existing tab throughout.

Both browser engines verify record `987` after two owner navigations. A
direct editor opening with the same referrer, and an editor opened after the
Add link was dismissed, each leaves the Save unconfirmed. Chromium phone-width
screens show the earlier state and the verified record. Independent Playwright
MCP verifies two owner navigations, one exact record read, four exports, no
reload replay and one detach. The browser console reports a favicon 404 and
a cache write error. The fixture and browser report zero page exceptions.
Node, Deno and Bun each pass 42 focused checks. Authenticated HeadHunter,
other Add destinations and first-record empty-state proof remain open under
HH18.

## Reproduce

With the project's Playwright browsers installed, run the focused hosted
entries from the repository root.

```sh
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated:webkit
```

| Earlier watcher                                                                                                | Verified owner Save                                                                                                          | Phone-width reload                                                                                                      |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| ![Unconfirmed Save after two owner navigations](../../screenshots/issue-56-cv-workplace-navigation/before.png) | ![Exact workplace record verified after two owner navigations](../../screenshots/issue-56-cv-workplace-navigation/after.png) | ![Same record recovered after reloading the CV panel](../../screenshots/issue-56-cv-workplace-navigation/mcp-phone.png) |

[Run evidence](data/cv-workplace-navigation.tar.gz)
· [File hashes](data/cv-workplace-navigation.tar.sha256.json)

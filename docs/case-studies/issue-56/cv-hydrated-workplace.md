# Verify workplace creation from a hydrated native list

The owned HeadHunter fixture shows a complete workplace list in its tab. A
separate authenticated read gets only a loading shell. On the earlier watcher
the owner's one native Save reached the fixture, but the missing list baseline
left the Save unconfirmed in CV.

The watcher reads the visible, unfiltered list during a trusted Add click. It
binds the captured IDs to the next new editor in that document, within 15
seconds. It records both CV exports before acknowledging the form. After the
owner saves and the editor closes, the watcher reads the visible list again.
It requires one additional ID, every previous ID, the exact saved record and
fresh exports that agree with the final fields and CV membership.

The watcher uses the owned tab's DOM, reads and existing listeners. A loading
or busy list, a filtered list, an unexpected Edit control, an empty live list
and a paginated or challenged document cannot supply the live ID set. A
synthetic Add or two newly visible IDs leaves the snapshots intact. The same
proof still requires genuine authenticated HeadHunter testing. Creation via
full navigation into a hydrated-only editor and creation of a first record
without explicit empty-state evidence remain open in HH18.

## Reproduce and inspect

Run the mandatory browser entry with Playwright installed.

```sh
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated:webkit
```

In the earlier-source run, the same native Add and Save reached one fixture
write and zero verified Saves. Both corrected engines verify record `987`
and refuse the synthetic Add and multiple added IDs. In every case Start
attaches one watcher, Stop detaches it, and the fixture reports no document
navigation. Node, Deno and Bun each pass 42 focused checks. An independent
390-pixel Playwright MCP run confirms one exact record read, four exports, no
reload replay, a recovered snapshot and one detach. The browser console
records a favicon 404 and a cache-write diagnostic. The fixture and browser
report zero page exceptions.

| Earlier watcher                                                                                              | Verified Save                                                                                         | Phone-width reload                                                                                          |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Save unconfirmed with an inert loading shell](../../screenshots/issue-56-cv-workplace-hydrated/before.png) | ![Exact workplace record 987 is verified](../../screenshots/issue-56-cv-workplace-hydrated/after.png) | ![Verified snapshot recovered after reload](../../screenshots/issue-56-cv-workplace-hydrated/mcp-phone.png) |

[Run evidence](data/cv-hydrated-workplace.tar.gz)
· [File hashes](data/cv-hydrated-workplace.tar.sha256.json)

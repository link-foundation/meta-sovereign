# Verify grouped HeadHunter positions and contextual workplace lists

The pinned HeadHunter automation reference identifies company cards with
multiple position rows and opens an experience list in the context of a résumé
using `resumeFrom` and `hhtmFrom=resume`. The two owned fixtures reproduce those
structures. On revision `8a5fd8e0`, each owner Save reaches the fixture once
while CV reports zero verified saves. [Pinned reference](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/experience-sites.mjs#L640)

The watcher requires one visible, usable Edit control per visible position
marker. Each Edit control in a grouped card must map to a distinct position
row within that card. The watcher accepts the full experience list with the
known résumé context parameters. Duplicate context parameters, an unknown
filter or fragment, and collapsed lists prevent use of that list as evidence.

The exact new workplace and fresh exports remain required. Chromium and
WebKit each observe one owner Save and verify record `987` for both
layouts. Each case stays in the original document. The existing browser group
also checks that a synthetic Add and multiple added IDs leave the snapshot
intact. The button fixture refuses missing or hidden position markers,
collapsed cards, and two Edit controls sharing a row.

## Reproduce

With the project's Playwright browsers installed, run the focused hosted
entries from the repository root.

```sh
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-hydrated:webkit
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-buttons
RUN_BROWSER_E2E=1 npm run test:e2e:cv-created-workplace-buttons:webkit
```

| Layout            | Earlier watcher                                                                                                      | Verified Save                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Grouped positions | ![Unconfirmed Save for a grouped company card](../../screenshots/issue-56-cv-workplace-grouped/before.png)           | ![Exact workplace record verified in a grouped card](../../screenshots/issue-56-cv-workplace-grouped/after.png)                   |
| Résumé context    | ![Unconfirmed Save for a résumé-context list](../../screenshots/issue-56-cv-workplace-grouped/contextual-before.png) | ![Exact workplace record verified in a résumé-context list](../../screenshots/issue-56-cv-workplace-grouped/contextual-after.png) |

Authenticated HeadHunter, a first record without positive empty-state evidence,
and hydrated list capture across full document navigation remain open under
HH18.

[Run evidence](data/cv-grouped-workplace.tar.gz)
· [File hashes](data/cv-grouped-workplace.tar.sha256.json)

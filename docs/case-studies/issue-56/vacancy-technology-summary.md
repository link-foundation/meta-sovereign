# Review technology names across cached vacancies

The corpus report on `41723740` showed technology and requirement totals.
Equivalent aliases, ambiguous names and spelling suggestions were available
when reviewing individual vacancies. The pinned HeadHunter reference also
aggregates these observations across its saved vacancy corpus.
[Pinned vacancy analysis](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancy-analysis.mjs)
· [Pinned statistics](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancy-stats.mjs)

In CV Sync, select a verified résumé export, analyze cached vacancies and
open **Corpus statistics** → **Technology review by vacancy**. The report
counts each observation once per vacancy. It retains the observed spelling
and exact canonical name or candidate set. Case-sensitive names and ambiguous
aliases stay distinct. Similar spellings remain suggestions. Each list shows
20 entries per page.

The CLI and both Lino encodings return the same saved summary. Recovery
recomputes the counts from the saved evidence and refuses altered totals,
even with a valid outer digest. Reports saved before the summary was added
still open. An explicit new analysis builds the summary from the current
cache and chosen export.

The earlier browser and CLI each reproduced the missing summary. Chromium
and WebKit passed the updated scenario, including reload at 390 pixels and
zero provider reads. Independent Playwright MCP verified keyboard submission,
one saved analysis, recovery and no horizontal overflow. It recorded one
favicon 404 and zero page exceptions. Node, Deno and Bun each passed 18
focused checks. Authenticated HeadHunter collection and the exact hosted
workflow still need verification under HH03.

## Reproduce

```sh
node --test --test-concurrency=1 js/tests/vacancy-technology-summary.test.js
RUN_BROWSER_E2E=1 npm run test:e2e:vacancy-technologies
RUN_BROWSER_E2E=1 npm run test:e2e:vacancy-technologies:webkit
```

| Earlier statistics                                                                                                                  | Corpus review                                                                                                                         | Phone-width reload                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| ![Earlier statistics with only technology and requirement counts](../../screenshots/issue-56-vacancy-technology-summary/before.png) | ![Corpus review with the distinct-vacancy counts beside the aliases](../../screenshots/issue-56-vacancy-technology-summary/after.png) | ![The recovered alias count at 390 pixels](../../screenshots/issue-56-vacancy-technology-summary/phone.png) |

[Run evidence](data/vacancy-technology-summary.tar.gz)
· [File hashes](data/vacancy-technology-summary.tar.sha256.json)

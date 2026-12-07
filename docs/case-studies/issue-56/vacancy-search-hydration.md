# Wait for the requested vacancy search to render

The pinned HeadHunter workflow distinguishes a blank page from a finished
search before advancing a salary tier. Its
[pagination loop](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancies.mjs#L1087-L1146)
also recognizes that provider pages can render after navigation finishes.

On published `cb0394c3`, the shared search reader takes one DOM snapshot
after navigation. A blank snapshot for the correct URL raises
`jobs-search-unavailable`. It can do so immediately before the vacancy cards
and next page render. The synthetic browser fixture inserts the exact requested
results as soon as the first native read has returned, which reproduces the
error without relying on network delays or private provider state.

The corrected reader reuses the vacancy description's bounded wait, observing
the same page at most every 250 milliseconds for up to 20 seconds inside the
existing owned read. It never issues another navigation to wait for the results.
A confirmed no-results view is terminal. A challenge, changed filter or
ambiguous page also ends the wait, and the normal validation still controls
which result or next page is accepted. Stop closes the browser and cancels the
read. Default-off `MS_JOBS_DISCOVERY_DEBUG=1` events record phases and read
counts.

## Reproduction and verification

```sh
node --max-old-space-size=384 experiments/issue-56/search-hydration-browser.mjs /tmp/search-hydration-before cb0394c3
node --max-old-space-size=384 experiments/issue-56/search-hydration-browser.mjs /tmp/search-hydration-after
node --max-old-space-size=384 --test --test-concurrency=1 js/tests/vacancy-search.test.js js/tests/vacancy-loading-bounds.test.js js/tests/vacancy-loading.test.js js/tests/hh-discovery-boundaries.test.js
```

The first command uses the published search module temporarily and restores the
working bytes when the browser drains. Three focused checks fail against the
published reader. The corrected Chromium case observes zero cards on the first
read and two on the second, then follows the exact next page with the original
résumé and filters. It also checks the previous page, complete cached vacancy
description, failed refresh, late-launch Stop and phone reload. The fixture
closes all six owned reads with zero provider clicks and no page errors.
The same 50 focused checks passed in Node, Deno and Bun. A separate Playwright
MCP run at 390 pixels observed the original two vacancy cards and one card on
the next page, with the original résumé, salary, sorting and remote filters.
Both owned reads closed with zero provider clicks or page errors.

| Earlier read ends before the cards appear                                                                   | The same request waits for the cards and its next page                                                    |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ![Search refusal before the provider page hydrates](../../screenshots/issue-56-search-hydration/before.png) | ![Results and continuation of the original search](../../screenshots/issue-56-search-hydration/after.png) |

![The original search after it renders in the phone viewport](../../screenshots/issue-56-search-hydration/phone.png)

The [source and run archive](data/vacancy-search-hydration.tar.gz) and
[hash manifest](data/vacancy-search-hydration.tar.sha256.json) preserve the
reproduction and test logs, pinned source and screenshots. Authenticated
provider acceptance, the reference's recovery after a persistently blank page
and the remaining HH02 criteria stay open.

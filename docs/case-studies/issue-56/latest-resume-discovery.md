# Discover vacancies for the latest HeadHunter résumé

Open **CV Sync**, choose a browser slot and select **Use the most recently
updated résumé in this browser slot** under **Discover vacancies**. Start the
finite search with the desired filters. The browser reads the current résumé
list in the same slot and picks the newest observed update across languages.
When dates are absent it uses HeadHunter's latest marker, then the observed list
order. The receipt shows the hash used for each page.

```sh
meta-sovereign vacancies-discovery-start \
  --latest-resume=true --browser-slot=jobs --max-pages=2 \
  --request-id=latest-resume-search
```

The CLI and both Lino encodings accept the same optional choice. A latest-résumé
request and an explicit résumé hash or search URL conflict. The owner can still
run the ordinary filtered search with either direct source. A challenge,
unconfirmed inventory, or empty inventory leaves the search unstarted. A
completed receipt and its exact résumé survive replay with the same request ID,
even if a more recent résumé appears. Start a new request to observe the list
again.

The completed discovery can be selected in the existing application batch. The
batch still requires its own confirmation and uses its normal application
résumé and cover-letter controls. Authenticated HeadHunter verification and
the full unattended search-to-application workflow remain open under HH08.

## Reproduce the change

In the baseline CV Sync panel, enter `russian-new` as the search résumé and
start discovery. The owned browser skips the résumé list and both fixture search
pages use `russian-new`. With the new checkbox enabled, the browser reads the
latest résumé list once and uses the newer `english` résumé across both pages.
Reload restores the acknowledged receipt. No provider control is clicked.

```sh
node --test --test-concurrency=1 js/tests/job-vacancy-discovery.test.js \
  js/tests/job-vacancy-discovery-controls.test.js js/tests/discovery-memory-controls.test.js
```

The Chromium fixture uses the real browser readers and serves an inert
HeadHunter DOM before the first search. The native scenario is also registered
in `js/tests/e2e-vacancy-discovery-browser.mjs` and passed locally in Chromium
and WebKit. Node and Deno each passed 37 focused checks.
An independent Playwright MCP run at 390 pixels sent one Start
request, restored the résumé after reload, and recorded no page errors.
The [source and verification archive](data/latest-resume-discovery.tar.gz) and
[hash manifest](data/latest-resume-discovery.tar.sha256.json) retain the evidence.

| Before                                                                                         | After                                                                                                |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Settings on the baseline](../../screenshots/issue-56-latest-resume/latest-resume-before.png) | ![Latest résumé checkbox selected](../../screenshots/issue-56-latest-resume/latest-resume-after.png) |

| Previous receipt on a phone                                                                                               | Latest-résumé receipt on a phone                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Restored search uses the old manual selection](../../screenshots/issue-56-latest-resume/latest-resume-before-phone.png) | ![Restored search uses the newest résumé](../../screenshots/issue-56-latest-resume/latest-resume-after-phone.png) |

# Requirement statistics for cached HeadHunter vacancies

The pinned HeadHunter statistical report counts each required line and requirement category once per vacancy. On `25ea4b7c`, running vacancy technology analysis from a verified résumé in CV shows technology and vacancy metadata counts. The report omits requirement frequencies and the count of confirmed applications. [Pinned statistical report](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancy-stats.mjs)

The cached report now includes confirmed application evidence and distinct-vacancy counts for repeated lines and categories from explicit English and Russian requirement sections. Preferred items and unrelated sections stay outside these counts. Normalization merges case and spacing variations per vacancy while the report retains employer spelling. The same report reaches CLI, text and binary Lino, and CV. Opening a report after reload recovers the saved analysis. Older reports remain readable, and altered summaries fail validation even with a recomputed fingerprint.

```sh
node --test --test-concurrency=1 js/tests/vacancy-requirement-summary.test.js js/tests/job-technology-analysis.test.js js/tests/vacancy-corpus.test.js
deno test -A js/tests/vacancy-requirement-summary.test.js js/tests/job-technology-analysis.test.js js/tests/vacancy-corpus.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/vacancy-requirements-browser.mjs docs/screenshots/issue-56-vacancy-requirements/after.png
```

In the fixture, the first vacancy repeats “Code review” with different case and spacing. The second also requires code review. The report counts two vacancies and one confirmed application, and retains the numeric quantity in a separate requirement. Node and Deno passed 23 checks each. Native Chromium made zero provider reads and the case runs in the hosted vacancy technologies group. Independent Playwright MCP verified the same saved report after reload, one analysis request, and phone-width rendering. The browser console recorded a favicon 404 and a cache-write diagnostic for the application bundle. The page reported zero exceptions. Remaining HH03 cache and application-time insight coverage stays open.

| Before                                                                                                               | After                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![Corpus statistics with technology and metadata counts](../../screenshots/issue-56-vacancy-requirements/before.png) | ![Corpus statistics with confirmed applications and required lines](../../screenshots/issue-56-vacancy-requirements/after.png) |

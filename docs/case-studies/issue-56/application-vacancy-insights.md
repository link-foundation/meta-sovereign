# HeadHunter application vacancy insights switch

The pinned [application configuration](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/config.mjs#L156-L181) exposes one switch for the vacancy insight features. At `3a116ff5`, the foreground application ignored `VACANCY_INSIGHTS=false` and the CV application settings offered individual collection and comparison controls.

Run the foreground application against the isolated fixture with `VACANCY_INSIGHTS=false`, or switch off **Vacancy insights** in CV. The native vacancy description remains available in the active review and the preview and entry route still use their own settings. The review does not cache the description or compare it with the original search résumé. The individual controls are available again when insights are enabled. The scope is application-time work. The separate discovery and manual collection actions retain their own settings and any existing archive.

The CLI accepts `--vacancy-insights`, `--no-vacancy-insights`, `VACANCY_INSIGHTS` and the `vacancyInsights` entry in a selected or current Lino settings file. Both Lino encodings share the same application options and batch settings. Receipts freeze the setting and effective collection and comparison policy. Status after closure recovers the choice without replaying the native preview. Old reviews with no master setting retain their signatures.

```sh
node --test --test-concurrency=1 js/tests/application-insight-controls.test.js
deno test -A --no-check js/tests/application-insight-controls.test.js
node experiments/issue-56/application-insights-browser.mjs docs/screenshots/issue-56-application-insights
```

Six focused tests fail on the published parent. The related checks passed 43 each in Node and Deno. They cover single and batch requests, both Lino encodings, the foreground environment and explicit flag precedence, malformed receipts, closure, and localized controls. The Chromium fixture renders the previous and current phone layout with no native entry or submission. Independent Playwright MCP verifies the disabled child controls, the available native route, the complete preview and recovery after reload at 390 pixels. The cache-directory and alias update controls, along with authenticated verification, remain open under HH03.

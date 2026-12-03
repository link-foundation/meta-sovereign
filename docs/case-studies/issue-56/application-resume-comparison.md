# HeadHunter vacancy comparison before application entry

The pinned [vacancy insight worker](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancy-insights.mjs#L38-L64) compares the full vacancy with the local export selected in the original search. Meta Sovereign could analyze a saved vacancy corpus through CV, but the application preview did not expose a comparison.

## Reproduction

Use a search URL containing the hash of an exported résumé. Open a vacancy that mentions a technology found in the export and one missing from it. The isolated fixture uses PostgreSQL and React Native. With revision `80a5d5b2`, the application preview has no comparison. The focused service regression fails with `undefined` where a `compared` receipt is expected.

The preview now uses the original search’s résumé hash and the current browser slot to resolve the private export. It checks the artifact’s bytes and metadata, then runs the existing technology matcher on the full vacancy before entry. The result names the search résumé and distinguishes technologies found in that export, missing requirements, missing preferred technologies and other missing mentions. A missing or unreadable exact export yields an unavailable comparison. The application preview stays available. A comparison describes the search résumé and carries no authority to choose a résumé, change its contents or submit an application.

Configure the comparison in the application panel or use `--compare-resume`, `--no-compare-resume`, `COMPARE_RESUME` or `compareResume` in Lino configuration. Discovery-backed batches already inherit the exact original search URL. Application and batch settings freeze at start. The application journal recovers a saved comparison read-only. With vacancy collection off, the comparison derived from the description stays in memory with the description.

```sh
node --test --test-concurrency=1 js/tests/application-resume-comparison.test.js
deno test -A --no-check js/tests/application-resume-comparison.test.js
node experiments/issue-56/application-resume-comparison-browser.mjs docs/screenshots/issue-56-application-resume-comparison
```

The focused check covers the matching export, tampered bytes, CLI opt-out, both Lino encodings and workspace recovery. The five related test files passed 41 checks each in Node and Deno. The Chromium scenario renders the published UI before the change and the corrected UI at phone width, reloads the result in all four locales and verifies zero native application entries or submissions. The screenshots use the same synthetic vacancy and export. An independent Playwright MCP run at 390 pixels recovered the same four technology labels after reload, reported no page exceptions or horizontal overflow, and closed the fixture with zero native clicks.

HH03 remains open for its private cache-directory and master insight settings, the separate verified alias-update workflow and authenticated verification.

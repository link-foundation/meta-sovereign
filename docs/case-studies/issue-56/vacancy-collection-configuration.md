# HeadHunter vacancy collection configuration

The pinned [HeadHunter command configuration](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/config.mjs#L156-L184) exposes `collect-vacancies` and `COLLECT_VACANCIES` independently of application entry. Meta Sovereign discovery and applications previously honored only `--no-collect-vacancies`.

## Reproduction and verification

Run an isolated application with `--configuration=selected.lenv` containing `collectVacancies: false`. Then run discovery with `COLLECT_VACANCIES=false` in its environment. Before this change, the application receipt reported `true` and the discovery receipt omitted the choice. Both focused regressions failed on the parent revision.

CLI flags now take priority over `COLLECT_VACANCIES`, followed by the selected or current `.lenv`. The two flag forms are mutually exclusive. `--no-collect-vacancies=false` still enables caching. An absent value preserves the existing default for independent starts and the frozen collection choice for a batch started from saved discovery. Status and stop retain the choice from the receipt.

The application fixture verifies that a selected configuration overrides the current-directory file without writing a vacancy cache row. The discovery fixture verifies the environment setting, its positive CLI override and malformed or conflicting flags before storage opens. The file-backed batch fixture verifies the environment setting and the absence of both a cached vacancy and journal prose. The existing discovery-backed batch check verifies inheritance when no setting is given. All 55 focused tests pass on Node and on Deno, including unchanged preview, application route and Lino receipt checks.

```sh
node --test --test-concurrency=1 js/tests/{application-collection-controls,discovery-memory-controls,job-application-batch-controls,job-vacancy-discovery,application-search-route-controls,application-preview-controls}.test.js
deno test -A --no-check js/tests/{application-collection-controls,discovery-memory-controls,job-application-batch-controls,job-vacancy-discovery,application-search-route-controls,application-preview-controls}.test.js
```

HH03 remains open for its private cache-directory and application-time insight contracts, authenticated verification and exact-head CI.

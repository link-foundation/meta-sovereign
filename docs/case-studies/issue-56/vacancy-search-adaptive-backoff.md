# Retry continuously blank HeadHunter searches during discovery

The pinned HeadHunter reader [waits 20 seconds before the first reload and doubles later waits up to 10 minutes](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancies.mjs#L1087-L1146). In the published Meta Sovereign reader, discovery used the same single retry as the foreground vacancy search. Two blank responses exhausted it before a page could return confirmed results.

An explicitly started discovery now increases the blank-document wait to 20, 40, 80 seconds and so on, capped at 10 minutes per wait. Each retry requires the same continuously blank document and the same exact search URL. The native document checks both conditions again immediately before reloading. A changed document, owner verification, or visible form ends that reload eligibility. Pages with visible loading content retain the ordinary hydration deadline. A successful response must still prove the original filters and current page before discovery records progress or inspects candidates. Discovery's acknowledged expiry and Stop continue to own the browser through retries. The foreground Search button uses one retry within its existing 60-second deadline.

## Reproduce

The browser fixture intercepts one frozen vacancy search URL and serves two blank responses. The third request serves two native vacancy cards. Each replay uses the current application and storage entry points. The parent replay loads the exact previous production reader from Git and gives it the fixture browser.

```sh
node --max-old-space-size=384 experiments/issue-56/vacancy-backoff-browser.mjs /tmp/blank-discovery-parent parent
node --max-old-space-size=384 experiments/issue-56/vacancy-backoff-browser.mjs /tmp/blank-discovery-recovered
```

The published reader ends with `jobs-search-unavailable`, zero pages and zero candidates after two requests. The adaptive reader completes with one visited page and two candidates. The fixture records three identical search requests at 0, 20,000 and 60,000 milliseconds on its controlled clock, one commanded search navigation and zero provider clicks. The Chromium and WebKit group exercised the existing foreground single retry and the adaptive discovery scenario. The independent Playwright MCP browser recovered the same receipt after reload at 390 px, with zero horizontal overflow, provider clicks, external browser requests or page errors.

The focused tests also inspect all retry intervals through the ten-minute cap, explicit Stop during the second wait, the overall deadline, a changed search, a verification challenge and visible pending content. The fixture replaces provider traffic with local responses. Signed-in HeadHunter verification and the remaining HH02, HH03 and HH05 acceptance checks are open.

| Published discovery                                                                                                                 | Adaptive discovery                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ![Discovery refuses the unconfirmed search after two blank responses](../../screenshots/issue-56-vacancy-search-backoff/before.png) | ![Discovery completes the original search with two candidates](../../screenshots/issue-56-vacancy-search-backoff/after.png) |

![The completed discovery receipt at phone width](../../screenshots/issue-56-vacancy-search-backoff/phone.png)

The [run and source archive](data/vacancy-search-adaptive-backoff.tar.gz) and [hash manifest](data/vacancy-search-adaptive-backoff.tar.sha256.json) preserve the regression and verification.

## Hosted browser inventory

The [hosted workflow contract job](https://github.com/link-foundation/meta-sovereign/actions/runs/47233715722/job/144708832227) for `76de0f63` failed at lines 654–685. The blank-search browser group registered the new adaptive scenario, and the inventory contract still expected the earlier list. The local contract reproduced the same mismatch. The updated contract requires both blank-search scenarios in that group, and all 15 focused browser registry checks pass. The [registry evidence archive](data/vacancy-backoff-registry.tar.gz) and [manifest](data/vacancy-backoff-registry.tar.sha256.json) retain the source and both results.

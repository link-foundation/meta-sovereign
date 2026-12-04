# Recover a vacancy search that stays blank

The pinned HeadHunter workflow [reloads a search page that stays blank](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/src/vacancies.mjs#L1087-L1146).
After the preceding fix, the shared search reader waits for a correct pending
page to render. Published `0cea1f70` still reports an unavailable search
when the page would render only after a reload.

The reader now permits one reload after the original document stays blank
throughout the 20-second observation. The page checks its own exact URL,
document identity, visible fields, results and verification markers in the
same execution as the reload. A changed filter, new document, visible form or
owner challenge releases the reload condition. Completion still requires a
valid main-frame response and evidence for the frozen search. The existing
60-second owned-browser deadline and Stop apply throughout, and a second
blank result remains unconfirmed. Neither salary tiers nor pagination advance
until the requested results are confirmed.

## Reproduce

The owned fixture serves an empty first response and two vacancy cards only
when the browser reloads that exact search URL.

```sh
MS_JOBS_DISCOVERY_DEBUG=1 node --max-old-space-size=384 experiments/issue-56/search-hydration-browser.mjs /tmp/blank-search-before 0cea1f70 blank
MS_JOBS_DISCOVERY_DEBUG=1 node --max-old-space-size=384 experiments/issue-56/search-hydration-browser.mjs /tmp/blank-search-after '' blank
```

The first command temporarily restores the published production reader. It
records a single provider navigation and a visible refusal. The corrected
Chromium scenario confirms two identical provider navigation requests in one
owned session, two results, the enabled original next page and zero provider
clicks. The unit regression also covers a changed URL, document, verification,
empty results, visible owner field and readable body text.

Local WebKit confirms the same two requests, two results, session closure and
zero provider clicks. Its first fixture run exposed a missing in-document UTF-8
declaration when the intercepted reload decoded the synthetic salary. Both
browser checks now assert the displayed `от 250 000 ₽`. Playwright MCP also
confirmed both cards and no horizontal overflow in a 390 px viewport. Its only
console error was a 404 for the local fixture favicon.

The retry runs in its own mandatory browser group on both engines. The shared
vacancy scenarios retain their existing process budget and shard assignment.

| Published behavior                                                                                 | After the same-page retry                                                                           |
| -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| ![Search refusal with one provider navigation](../../screenshots/issue-56-blank-search/before.png) | ![Two recovered vacancy results in the CV panel](../../screenshots/issue-56-blank-search/after.png) |

![The recovered first result at phone width](../../screenshots/issue-56-blank-search/phone.png)

The [source and run archive](data/vacancy-search-blank-recovery.tar.gz) and
[hash manifest](data/vacancy-search-blank-recovery.tar.sha256.json) preserve the
published regression, successful browser receipts, focused checks and rendered
screenshots.

Foreground search uses one retry within its owned deadline. Explicit discovery
now uses [increasing blank-page waits](vacancy-search-adaptive-backoff.md)
within its acknowledged duration. Authenticated HH02 acceptance remains open.

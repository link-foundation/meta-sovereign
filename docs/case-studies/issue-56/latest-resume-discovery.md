# Discover vacancies for the latest HeadHunter résumé

Open **CV Sync**, choose a browser slot and select **Use the latest résumé in
this browser slot, with the selected language preference** under
**Discover vacancies**. Start the
finite search with the desired filters. The browser reads the current résumé
list in the same slot and applies the selected résumé language preference.
When dates are absent it uses HeadHunter's latest marker, then the observed list
order. The receipt shows the hash used for each page.

```sh
meta-sovereign vacancies-discovery-start \
  --latest-resume=true --resume-language=any --browser-slot=jobs --max-pages=2 \
  --request-id=latest-resume-search
```

The CLI and both Lino encodings accept the same optional choice. A latest-résumé
request and an explicit résumé hash or search URL conflict. The owner can still
run the ordinary filtered search with either direct source. A challenge,
unconfirmed inventory, or empty inventory leaves the search unstarted. A
completed receipt and its exact résumé survive replay with the same request ID,
even if a more recent résumé appears. Start a new request to observe the list
again.

## Honor the résumé language in suggested discovery

The pinned HeadHunter workflow defaults to the Russian résumé. CV Sync already
offers **Resume language preference**, but on `7d74228e` it sent the search
filters without that preference. The shared discovery service always passed
`any` to the résumé chooser. A fixture with a newer English résumé and two
Russian résumés reproduced the wrong choice through both Lino encodings, the
foreground CLI and Chromium.

Latest-résumé discovery now uses the same chooser as vacancy search. The
default prefers Russian. Choose English to prefer English, or Any to choose
the newest observed résumé across languages. Verified native export language
outranks title hints. If the inventory has no résumé in the preferred language,
the existing chooser falls back to the full confirmed list. A pasted search
URL or explicit résumé hash retains its existing direct selection behavior.

For the combined command, set `--discovery-resume-language=ru|en|any`. A
standalone latest-résumé discovery uses `--resume-language=ru|en|any`. Both
Lino encodings take `discoverySearch.resumeLanguage` for the combined run and
`resumeLanguage` for standalone discovery. Changing the language clears a
prepared batch confirmation and conflicts with a reused request ID when its
effective options change. Existing receipts retain their saved résumé through
replay.

Node, Deno and Bun each passed 42 focused tests. Chromium and WebKit selected
the latest Russian résumé, retained the query and remote-work filter, and
restored the preview after reload with zero provider clicks. The corresponding
parent preview selected the newer English résumé in the same fixture.
Standalone Chromium discovery with **Any** selected English on both pages.
An independent 390-pixel Playwright MCP run verified that changing the
language clears confirmation, restored the same receipt and closed all three
fixture sessions with zero provider clicks. The browser reported a missing
favicon and a cache-write error during the run. The receipt restored
successfully and the page reported no JavaScript exceptions or overflow.
The [verification archive](data/suggested-resume-language.tar.gz) and
[hash manifest](data/suggested-resume-language.tar.sha256.json) retain the
parent failure, fixtures, logs and screenshots.

| Before                                                                                                                               | After                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| ![English résumé in the parent preview](../../screenshots/issue-56-suggested-resume-language/suggested-application-before-phone.png) | ![Latest Russian résumé in the fixed preview](../../screenshots/issue-56-suggested-resume-language/suggested-application-after-phone.png) |

## Explain which résumé was selected

The latest-résumé path reads the current slot inventory. On `ab5d2c37`, it
sent those browser observations straight to the chooser. A Russian export with
a Latin title therefore lost to a Cyrillic title even when its native export
was already verified in the same slot. The focused regression reproduces that
selection with saved synthetic exports and no live account.

Discovery rechecks revision-matched native exports with the existing résumé
language verifier before it applies a Russian or English preference. An
explicit **Any** uses the dated list directly. The saved receipt includes
`resumeChoice` with the selected hash, the preference, the selection reason,
and the source of language evidence. The CLI and both Lino encodings expose
the same fields. CV Sync displays the reason, with an explicit résumé-title
hint when it had no matching native export. Earlier receipts still replay
with their original hash and omit the explanation.

Node, Deno and Bun each passed 52 focused tests. Chromium and WebKit showed
the selection reason and the language hint after a suggested run. Chromium
also verified the standalone **Any** receipt. Independent Playwright MCP
restored the explanation after reload at 390 pixels with no page exceptions or
overflow and zero provider clicks. Its console recorded a missing favicon and
a cache-write error during the run. The [archive](data/discovery-verified-language.tar.gz)
and [hash manifest](data/discovery-verified-language.tar.sha256.json) preserve
the focused results and browser evidence.

| Before                                                                                                                                               | After                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Saved receipt shows the résumé hash and vacancy count](../../screenshots/issue-56-suggested-resume-language/suggested-application-after-phone.png) | ![Saved receipt shows the selection reason and title language hint](../../screenshots/issue-56-discovery-choice/suggested-application-after-phone.png) |

## Run a paced batch from suggested vacancies

The CLI can discover and apply in one foreground invocation. Choose a cover
letter, a fresh request ID and the existing confirmation policy. The default
holds Send for owner review. An explicit `--confirm=none` waits for the paced
batch to drain without reading stdin.

```sh
meta-sovereign vacancies-application-batch \
  --request-id=suggested-vacancies --cover-letter-file=./my-letter.txt \
  --discovery-max-pages=2 --max-applications=1 --confirm=none
```

Both stages use the same request ID and slot. The first receipt records the
selected résumé, search URL and eligible vacancies. The batch consumes that
completed receipt and reapplies current vacancy exclusions before native
review. An empty search reports zero eligible vacancies. A failed or
interrupted search ends before admission. Replaying a completed run with
the same settings reads both saved receipts. A changed batch or discovery
configuration for an existing receipt conflicts.

The exact parent rejects the foreground command without a vacancy file or a
previous discovery. The focused service fixture starts one search for the
newer résumé, observes one simulated provider delivery, and returns it on
replay with no additional résumé reads, vacancy searches or submissions.
Additional cases exercise refusal before opening a store and a Stop signal
during search or batch admission. An empty acknowledged search creates no
application receipt. All 28 focused tests pass on Node and on Deno.
The [logs and source snapshots](data/suggested-application-cli.tar.gz) and
[hash manifest](data/suggested-application-cli.tar.sha256.json) retain the
parent failure and the current results.

In **CV Sync**, enter the cover letter, configure the discovery limits and batch
settings, and check the batch confirmation. Choose **Find suggestions and
start batch** to begin both stages in the selected slot. The action is
available when neither a direct source nor a saved discovery is selected. During
discovery, **Stop suggestions and batch** prevents batch admission. The ordinary
batch controls take over after admission. The suggested receipt shows the
observed résumé and eligible count after reload.

Lino text and binary expose the same actions at
`POST /api/vacancies/application-suggested-start`,
`GET /api/vacancies/application-suggested-status`, and
`POST /api/vacancies/application-suggested-stop`. Start takes the existing batch
settings, `confirm: true`, and optional `discoveryMaxPages` and
`discoveryMaxVacancies` limits. Status and Stop address the same browser slot
and request ID. Preview retains the owner’s Send confirmation setting and
makes no native application clicks.

The parent Chromium bundle has no combined action. The focused Chromium
fixture showed two eligible vacancies over two search pages and restored the
receipt after reload with zero provider clicks. Both Lino encodings covered
the exact same saved receipt, slot isolation, changed settings, empty or
unconfirmed input, and stopping during search and durable admission.
Node and Deno each passed 18 focused checks. The independent 390-pixel
Playwright MCP run verified the singular receipt after reload and recorded one
Start request with no page errors.
The [test and browser archive](data/suggested-application-interfaces.tar.gz)
and [hash manifest](data/suggested-application-interfaces.tar.sha256.json)
retain the verification.

| Before                                                                                                        | After                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| ![Existing batch controls](../../screenshots/issue-56-suggested-application/suggested-application-before.png) | ![Combined suggested-vacancy start](../../screenshots/issue-56-suggested-application/suggested-application-after.png) |

[Restored phone preview](../../screenshots/issue-56-suggested-application/suggested-application-after-phone.png) and
[Playwright MCP phone preview](../../screenshots/issue-56-suggested-application/suggested-application-mcp-phone.png).

The completed discovery can be selected in the existing application batch. The
batch still requires its own confirmation and uses its normal application
résumé and cover-letter controls. Authenticated HeadHunter verification and
the full unattended search-to-application workflow remain open under HH08.

## Keep the configured search in a suggested batch

In CV Sync, set the vacancy query, filters, and discovery limits before
confirming the combined start. A settings change clears the confirmation.
This flow still picks the latest résumé from the selected slot. To use a
pasted search URL, run normal discovery and choose its completed receipt
in the batch.

The CLI supports the same search settings as prefixed flags, including
`--discovery-query`, `--discovery-remote`, `--discovery-max-pages` and
`--discovery-duration-ms`. Both Lino encodings accept the search fields in
`discoverySearch` and the bounds as `discoveryMaxPages`,
`discoveryMaxVacancies` and `discoveryDurationMs`. Direct search URLs or résumé
hashes in `discoverySearch` are refused before any provider reads.

The CLI and both Lino encodings on the parent omitted an explicit query.
The updated Chromium scenario observed the query, remote filter, one-page limit
and latest résumé, restored one eligible vacancy on reload, and made zero
provider clicks. Phone-width Playwright MCP verified that editing the search
clears the previous confirmation and that one fresh Start restores the preview.
The [verification archive](data/suggested-search-settings.tar.gz) and
[hash manifest](data/suggested-search-settings.tar.sha256.json) retain the
failing parent and focused results.

[Combined controls](../../screenshots/issue-56-suggested-search-settings/suggested-application-after.png)
and [restored phone preview](../../screenshots/issue-56-suggested-search-settings/suggested-application-mcp-phone.png).

## Stop while the first receipt is saving

The regression holds the private suggestion record write open, sends Stop for
the same request and releases the write. On `f8a430ad`, Stop returned
`discovering`. Start previously assigned the request owner only after writing
both records, so Stop missed it if the first write was still pending.

Start now assigns the request owner before saving. Stop aborts that request and
waits for its receipt. Both calls return `stopped`, discovery has no receipt
and no search starts. Repeating Start with the same ID returns the same
stopped result. Node and Deno each passed 35 focused checks, including the
existing Stop checks during search and batch admission.

```sh
node --test --test-concurrency=1 --test-name-pattern='stop during durable suggestion admission' \
  js/tests/suggested-application-interfaces.test.js
```

[Parent failure, focused results and exact sources](data/suggested-application-admission.tar.gz) ·
[File hashes](data/suggested-application-admission.tar.sha256.json).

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
in `js/tests/e2e-vacancy-discovery-settings-browser.mjs` and passed locally in Chromium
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

## Reset the batch confirmation with the search settings

The published Chromium shard failed at `suggested-application-browser.mjs:73`.
Immediately after a change from English to Russian, the checkbox still reported
`true`. The confirmation reset ran in an effect after React rendered the new
settings. The panel now binds the checked state to the current settings, receipt
IDs and browser slot during render. Returning to a previously confirmed language
also requires a fresh confirmation.
[Hosted Chromium failure](https://github.com/link-foundation/meta-sovereign/actions/runs/47364812143/job/145156281706)

The focused Chromium scenario changes the language in both directions, checks
that Start is disabled until confirmation, then runs the synthetic test-mode batch.
It restores one eligible vacancy for `russian-new` after reload and records zero
provider clicks.

```sh
RUN_BROWSER_E2E=1 npm run test:e2e:vacancy-suggestions
```

[Hosted excerpt and local Chromium evidence](data/suggested-discovery-confirmation.tar.gz) ·
[File hashes](data/suggested-discovery-confirmation.tar.sha256.json).

# Salary ranges with two bases and reviewed nearest bands

The [pinned reference README](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/README.md#L765-L783)
requires a contradictory net/gross question to select a chat option only when
both configured amounts fit the same unique band. Its
[salary option tests](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/tests/salary-options.test.mjs)
also require a unique nearest band for reviewed form prefills, while chat gaps,
equidistant bands and incompatible currencies remain unresolved.

At parent `640de38b`, the shared salary planner resolved a dual-basis question to
`amounts: { net: 6000, gross: 7100 }`, but its choice selector accepted only a
single `amount`. It consequently rejected `USD 5000–8000`, even though both
amounts fit that unique range. Separately, the numeric range matcher exposed
only a containment predicate, so forms could not propose a unique nearest band.
These are original QA12/QA13/QA15 requirements, not scope reductions.

The shared matcher now checks every resolved amount against the same band and
retains currency, basis, period and overlap guards. A label specifying only net
or only gross cannot stand in for both bases. A single configured amount may
use a unique nearest band only in field planning; the result explicitly records
`contained: false` and requires review. Chat planning still needs containment,
and a conflicting dual-basis question never uses nearest-band fallback. The later
[per-basis nearest correction](salary-nearest-bases.md) permits a reviewed form
proposal when both independently choose the same unique nearest band; chat still
requires containment. Current
configured targets override a plain stale saved salary band. Missing targets,
unapproved settings and rejected wording keep their existing holds.

To reproduce the two failures without building another checkout:

```sh
node --max-old-space-size=384 \
  --import ./experiments/issue-56/salary-options-before.mjs \
  --test --test-concurrency=1 js/tests/salary-option-contract.test.js
```

All four new regressions fail on the exact parent modules. The four new checks
and twenty-five related salary, delivery-guard and form-guidance checks pass
with concurrency one. They cover dual-basis agreement, conflicting bases,
overlaps, currency/period mismatch, approval and rejected wording, current-value
priority, nearest-band ties, protected options, CLI, offline planning, both
default Lino transports, real form proposals and preserved knowledge records.
The existing delivery tests still revalidate either configured amount after
typing and refuse delivery/outbox admission when it changes.

The mandatory `forms-answers` browser group now runs the native salary scenario
in both hosted engines. Locally, one Chromium scenario fails on the parent and
passes after the fix. It reads an actual select and radio group through Browser
Commander, verifies planning has no effects, explicitly applies only two chosen
fields, checks positive native readback and retry receipts, preserves the owner's
comment and closes with zero submissions. An independent Playwright MCP session
uses the production UI and Lino API against a second owned fixture; it obtains
the same two receipts and visible selected values. Its fixture records exactly
the two control changes and closes without submission. These are synthetic
forms, with no personal account or live application submitted.

Before, both choices remain unresolved on the parent:

![Parent salary form](../../screenshots/issue-56-salary-options-before.png)

After explicit review, the containing select and nearest radio retain their
actual selected values:

![Reviewed salary form](../../screenshots/issue-56-salary-options-after.png)

The shared UI independently displays the readback:

![Independent MCP readback](../../screenshots/issue-56-salary-options-mcp.png)

The checked evidence archive retains the exact parent modules, all failure and
passing logs, pinned reference responses, source bytes and screenshots. Full
QA12/QA13/QA15 acceptance and every other unchecked original requirement remain
required; this local evidence does not establish hosted acceptance or complete
the issue. PR57 remains draft and unmerged.

## Keep gross qualifiers and signed amounts distinct from ranges

The shared planner read the Russian gross-pay qualifier `до вычета налогов`
as an inclusive ceiling. With a configured gross target of 7,100 USD, both
fixed choices of 7,100 and 8,000 USD appeared to contain the target. It also
discarded the leading sign on a single negative amount, so a net target of
6,000 USD matched `USD −6000`. The classifier now checks the leading sign
before comparing amounts and excludes recognized gross qualifiers from the
one-number ceiling check. Explicit ceilings such as `До 8000 USD` still work
with a gross qualifier attached.

The focused regressions cover chat and Forms, ASCII and Unicode negative signs,
explicit ceilings and positive ranges. CLI, offline and both Lino encodings
retain unresolved choices without changing stored rules.

```sh
node --import ./experiments/issue-56/salary-option-boundaries-before.mjs \
  --test --test-concurrency=1 js/tests/salary-range-syntax.test.js
node --test --test-concurrency=1 js/tests/salary-range-syntax.test.js
```

In the owned Playwright MCP fixture, the parent offered the negative amount and
left the gross choices unresolved. After the fix, the gross target has a
positive native readback only after explicit review. The negative field stays
empty. The fixture verifies the owner comment, a recoverable receipt, and zero
submissions in both runs.

| Parent                                                                                                   | Corrected                                                                                                  |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![Negative choice selected after review](../../screenshots/issue-56-salary-option-boundaries/before.png) | ![Exact gross choice selected after review](../../screenshots/issue-56-salary-option-boundaries/after.png) |

QA13 still requires authenticated provider execution and hosted acceptance.
The [verification archive](data/salary-option-boundaries.tar.gz) contains the
parent failures, 29 passing tests per runtime on Node and Deno, the Chromium and
WebKit receipts, and both independent Forms captures' logs.

## Keep qualified salary floors and ceilings inclusive

With a USD 6,000 net target, the shared planner matched `No more than USD 5000`
as a lower bound. It ignored the leading `No` and matched `more than`. It
also read `No less than USD 6000` as an exclusive upper bound. The parser now
recognizes both qualified phrases as inclusive boundaries before open bounds.
Chat and Forms use the same matcher. CLI, offline and both Lino previews use
that selection and leave stored rules intact.

```sh
node --import ./experiments/issue-56/salary-qualified-bounds-before.mjs \
  --test --test-concurrency=1 --test-name-pattern='no more than and no less than' \
  js/tests/salary-range-syntax.test.js
node --test --test-concurrency=1 js/tests/salary-range-syntax.test.js \
  js/tests/salary-option-contract.test.js js/tests/salary-band-overlap.test.js
```

The first command reproduces the failure at `218fd605`. The focused test set
passes all 15 checks on each of Node, Deno and Bun. The hosted Forms browser
scenario exercises the corrected choice. An independent Playwright MCP run
opened the owned form through the production UI on each revision, explicitly
applied one field, recovered the receipt without a second edit and verified the
selected value in the browser. Both runs preserved the owner comment and closed
with zero submissions.

| Before                                                                                                                     | After                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![The USD 5,000 ceiling is selected for a USD 6,000 target](../../screenshots/issue-56-salary-qualified-bounds/before.png) | ![The inclusive USD 6,000 floor is selected](../../screenshots/issue-56-salary-qualified-bounds/after.png) |

The [evidence archive](data/salary-qualified-bounds.tar.gz) preserves the
parent failure, runtime results, browser receipts and exact matcher sources.
Authenticated provider execution and hosted acceptance for QA13 remain open.

## Review qualified two-number salary labels

With a USD 6,000 net target, the planner proposed `Under USD 5000–8000`
as an ordinary interval and left `Не более 8000 USD` unresolved. It now
holds a two-number label with a one-sided qualifier for review and interprets
the Russian label as an inclusive USD 8,000 ceiling. The same rule handles
`At most`, `No higher than`, `No lower than` and equivalent Russian wording.

```sh
node --import ./experiments/issue-56/salary-qualified-interval-before.mjs \
  --test --test-concurrency=1 js/tests/salary-range-syntax.test.js
node --test --test-concurrency=1 js/tests/salary-range-syntax.test.js \
  js/tests/salary-option-contract.test.js js/tests/salary-band-overlap.test.js
```

The focused Chromium Forms scenario confirms six native choices, leaves the
qualified interval blank, recovers the same receipts on retry and closes the
browser with zero submissions. Independent Playwright MCP runs applied one
proposal per revision and confirmed one native edit and zero submissions each.

| Before                                                                                                                          | After                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| ![The qualified interval is selected and the ceiling is blank](../../screenshots/issue-56-salary-qualified-interval/before.png) | ![The qualified interval is blank and the Russian ceiling is selected](../../screenshots/issue-56-salary-qualified-interval/after.png) |

The [evidence archive](data/salary-qualified-interval.tar.gz) contains the
parent and corrected sources, focused runtime results and browser readback.

## Review salary labels ending in “or less”

With USD 6,000 saved as the current net target, open the salary fixture in
Forms. On `7266ff32`, the form proposes the nearest fixed amount of USD
6,500 over `USD 8000 or less`. It also proposes `USD 5000–8000 or less`
as a two-sided interval. The shared matcher now recognizes inclusive
ceiling suffixes in English and Russian. The single-number ceiling contains
the target, while the two-number label remains blank for owner review.

```sh
node --import ./experiments/issue-56/salary-ceiling-suffix-before.mjs \
  --test --test-concurrency=1 js/tests/salary-range-syntax.test.js
node --test --test-concurrency=1 js/tests/salary-{range-syntax,band-numbers,option-contract}.test.js
FORMS_SALARY_OPTIONS_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=chromium \
  E2E_EXECUTABLE_PATH=/opt/google/chrome/chrome node js/tests/e2e-forms-reader-browser.mjs
```

Two assertions fail on the parent revision. All 18 focused tests pass on Node,
Deno and Bun with the fix. Chromium verifies seven native choices and repeat receipts.
The Playwright MCP comparison checks the owner-applied choices on each
revision, preserves the owner’s comment and records zero submissions.

| Before                                                                                                               | After                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The fixed amount and qualified interval are selected](../../screenshots/issue-56-salary-ceiling-suffix/before.png) | ![The single-number ceiling is selected and the qualified interval remains blank](../../screenshots/issue-56-salary-ceiling-suffix/after.png) |

[Evidence archive](data/salary-ceiling-suffix.tar.gz) ·
[Entry hashes](data/salary-ceiling-suffix.tar.sha256.json).

## Review labels that give both a salary floor and ceiling

Open the synthetic salary fixture in Forms with a USD 6,000 net target. On
`a0370233`, the planner leaves `At least USD 6000 and at most USD 8000`
blank and proposes `At least USD 6000 and up to an agreed maximum`.
The shared planner now requires an explicit amount for each bound in a paired
range. It honors inclusive and exclusive bounds in either order. The first
option contains the target and the second remains open for review.

```sh
node --import ./experiments/issue-56/salary-paired-bounds-before.mjs \
  --test --test-concurrency=1 js/tests/salary-range-syntax.test.js
node --test --test-concurrency=1 js/tests/salary-{range-syntax,band-numbers,option-contract,band-overlap}.test.js
FORMS_SALARY_OPTIONS_ONLY=1 RUN_BROWSER_E2E=1 E2E_BROWSER=webkit \
  node js/tests/e2e-forms-reader-browser.mjs
```

Four assertions fail on the original planner. All 25 focused Node checks pass
on the revision, including CLI, offline preview and both Lino encodings.
WebKit verifies eight approved native fields, identical receipts on retry,
and zero submissions. Independent Chromium Playwright MCP runs confirm one
explicitly applied native choice per revision and preserve the owner comment.

| Before                                                                                                                         | After                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| ![The incomplete range is applied and the complete range is blank](../../screenshots/issue-56-salary-paired-bounds/before.png) | ![The complete range is applied and the incomplete range is blank](../../screenshots/issue-56-salary-paired-bounds/after.png) |

[Evidence archive](data/salary-paired-bounds.tar.gz) ·
[Entry hashes](data/salary-paired-bounds.tar.sha256.json).

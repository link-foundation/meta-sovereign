# Question templates retain link identity

Issue [#56](https://github.com/link-foundation/meta-sovereign/issues/56),
PR [#57](https://github.com/link-foundation/meta-sovereign/pull/57), 2026-11-14.

The published `f5e62321` matcher checked only whether either text contained
`http:`, `https:` or `www.`. A template already containing a URL could absorb
a second URL through its wildcard gap. Bare domains and action schemes could
also disappear into the gap. Exact normalization discarded punctuation and
folded case before comparison, hiding changes to a URL path or query.

## Reproduction and correction

Save and approve `Do you have https://company.test … experience?` with the answer
`Five years.`. Inspect the actual native question
`Do you have https://company.test https://other.test experience?`.
The parent reports **Pattern match** without requiring review. The corrected
matcher reports **Approximate match**, requiring fresh review. Inspecting either
version sends nothing; this experiment never authorizes or attempts a reply.

The shared matcher now compares ordered, repeated full text-link targets before
exact normalization or template expansion. URL path case and punctuation remain
significant. Scheme links, bare domains, international domains, `mailto:` and
`tel:` targets participate. Bare host casing remains immaterial. A bare name such
as `example.zip` or `resume.pdf` can be a domain or a filename; introducing it
also requires review. Unchanged technical filenames retain normal question case
folding. Ambiguous trailing URL punctuation conservatively requires review.

Chat previews reuse the text scanner while retaining their HTTP/bare-domain
selection, ordinary filename exclusions and display-punctuation trimming. Link
recognition itself performs no network requests or navigation. Hidden rich-text
link entities absent from the captured question text are outside this change;
this unit does not establish complete provider or contextual parity for QA04.

## Verification

- The exact parent fails four of six new regression cases; two compatibility
  cases pass. The final focused Node and Deno runs each pass eleven cases,
  including saved-rule foreground CLI, offline controls and both default Lino
  encodings. Five provider planners each produce a real draft requiring review.
- Thirty-four existing question-automation, language and chat-preview checks
  pass. The focused CI contract retains the mandatory browser group and its
  scenario budget in both engines.
- Finite native Chromium captures the actual parent behavior and corrected
  behavior, with desktop and phone screenshots and no page errors. The existing
  saved-template scenario also obtains one positive outgoing receipt, preserves
  its exact answer and locks replay after reload. Its effects belong to its own
  disposable fixture, separate from the zero-send link-guard fixture.
- Independent Playwright MCP saves the URL template through the production UI,
  reads the native question and verifies the review requirement at phone width.
  The owned fixture closes with zero choice clicks, zero text sends and an empty
  composer. Console evidence retains a favicon 404 and a handled cache-write
  diagnostic; no clean-console claim is made.
- Scoped strict lint, formatting, secret scanning, diff and the unchanged 6.5%
  duplication limit are checked before publishing. Hosted checks for the final
  commit remain required.

The first lint draft added one decision to an already full matcher and exceeded
the existing complexity limit. Moving link validation into the bounded input
validator fixes that warning without relaxing the rule. The first screenshots
placed the match label at the viewport edge; the retained final screenshots
scroll the actual label into view. Draft logs are retained alongside final logs.

![Parent approves the extra link](../../screenshots/issue-56-template-link-guards/link-guard-before-phone.png)
![Corrected question requires review](../../screenshots/issue-56-template-link-guards/link-guard-after-phone.png)

The checked [evidence archive](data/question-template-links.tar.gz) and
[SHA-256 manifest](data/question-template-links.tar.sha256.json) preserve source
snapshots, exact-parent matcher bytes, finite regressions, browser and MCP
receipts and screenshot hashes. Reproduce the focused parent failure with
`python3 -B experiments/issue-56/question-template-links-before.py --before`.
Add `--native` and an available `E2E_EXECUTABLE_PATH` for the isolated native
comparison. This is a production matcher correction; all remaining issue #56
criteria stay required and PR57 remains draft and unmerged.

## An IP address inherits the page's scheme

Save `Can we use … to submit?` and approve `Yes, that works.`. Preview
`Can we use //[2001:db8::1]/Case to submit?` in Questions. The preceding
scanner at `14586d90` reports **Pattern match**. An IPv4 literal such as
`//192.0.2.1:8080/Case` reaches the same unguarded matcher. Changing
`/Case` to `/case` could also inherit an exact approval. Both addresses are
reserved documentation examples. The fixtures make no requests to them.

Shared question and notice review now retains both literal destinations,
including the port, the query, and the original path case. The IPv6 preview
reports **No matching answer**, leaves the composer empty and disables Send.
The six shared provider planners return only a review-required suggestion for
both examples. The CLI, offline controls
and both Lino encodings hold both cases for review. Chat's HTTP
preview selection keeps its existing behavior.

Run the focused checks from the repository root. Add `--native` and an
available `E2E_EXECUTABLE_PATH` for the isolated Chromium fixture. Use
`--before` for the exact parent comparison.

```sh
python3 -B experiments/issue-56/question-template-ip-destinations.py
```

![Parent reuses the template approval](../../screenshots/issue-56-template-ipv6-guard/ipv6-guard-before-phone.png)
![Questions holds the new destination for review](../../screenshots/issue-56-template-ipv6-guard/ipv6-guard-after-phone.png)

The actual-parent comparison fails five regressions. All 27 focused checks pass
under Node and Deno. The native Chromium comparison recorded zero provider
sends on both revisions. Independent Playwright MCP confirmed the corrected
390-pixel review with an empty composer, disabled Send, no page exception and
no overflow. The fixture closed with zero clicks and sends. Its console log
retains a favicon 404.

The [logs and source snapshots](data/question-template-ip-destinations.tar.gz)
and [hash manifest](data/question-template-ip-destinations.tar.sha256.json)
preserve the exact-parent failures, offline transport checks, browser receipts
and screenshot hashes.

QA04 stays open for the remaining provider and context cases.

## Bare IP destinations

On `16056e0a`, preview `Can we use [2001:db8::1]/Case to submit?` against the
approved `Can we use … to submit?` rule. Questions reports a pattern match and
fills the reviewed reply. An IPv4 destination placed directly in the question
has the same result. A saved rule with `/case` also matches a question with
`/Case` exactly.

Shared question and notice review now includes bare dotted IPv4 addresses and
bracketed IPv6 destinations, preserving ports, paths and queries. The parser
keeps dotted hostnames intact, and Chat keeps its existing link preview behavior.
Six regressions fail on the preceding scanner. All 32 focused checks pass on Node,
Deno and Bun, including provider planners, the CLI, offline controls and both
Lino encodings.

```sh
python3 -B experiments/issue-56/question-template-ip-destinations.py --bare --before
python3 -B experiments/issue-56/question-template-ip-destinations.py --bare
E2E_EXECUTABLE_PATH=/usr/bin/google-chrome python3 -B experiments/issue-56/question-template-ip-destinations.py --bare --native
```

Independent Playwright verification at phone width shows **No matching answer**,
an empty composer and disabled Send. The local fixture closed with zero choice
clicks or text sends. The browser reported no page exceptions or horizontal
overflow and logged a favicon 404.

| Before                                                                                                                                  | After                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| ![A bare IP destination reuses an approved match](../../screenshots/issue-56-template-bare-ipv6-guard/bare-ipv6-guard-before-phone.png) | ![Questions leaves the new address for review](../../screenshots/issue-56-template-bare-ipv6-guard/bare-ipv6-guard-after-phone.png) |

[Regression and browser logs](data/question-template-bare-address.tar.gz) · [SHA-256 manifest](data/question-template-bare-address.tar.sha256.json)

## Text-message and calling destinations

On `589e758b`, save and approve `Can we use … to submit?` with the reply
`Yes, that works.`. Inspect `Can we use sms:+1-202-555-0100 to submit?` in
Questions. The saved pattern reports **Pattern match** and **Approved and
complete**. The address scanner recognized `mailto:` and `tel:` but skipped
the SMS destination, so the wildcard could absorb it. Folding case also hid
changes in an SMS message body or SIP parameter.

The shared review scanner preserves explicit SMS, MMS, SIP and web destinations
with their original spelling. Ordinary colon-delimited technical terms such
as `API:GraphQL` retain their existing case-insensitive matching. Chat link
previews use the same scanner as before. [SMS URI syntax, RFC 5724](https://www.rfc-editor.org/rfc/rfc5724.html#section-2.2) · [SIP and SIPS URIs, RFC 3261](https://www.rfc-editor.org/rfc/rfc3261.html#section-19.1) · [WHATWG URL parsing](https://url.spec.whatwg.org/#url-parsing)

Questions now shows **Approximate match** and requires review before automatic
sending. The suggested reply remains available for an explicit owner action.
Chromium and independent Playwright MCP verification recorded zero sends, and
the MCP viewport measured 390 pixels with no horizontal overflow or page
exceptions. All 35 focused tests passed on Node, Deno and Bun, including the
CLI, offline controls, both Lino encodings and shared provider planning.

```sh
node --test --test-concurrency=1 js/tests/question-template-links.test.js js/tests/question-template-workflows.test.js
RUN_BROWSER_E2E=1 E2E_EXECUTABLE_PATH=/usr/bin/google-chrome node experiments/issue-56/question-template-sms-browser.mjs
```

| Before                                                                                                                        | After                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| ![A new SMS destination inherits an approved match](../../screenshots/issue-56-template-sms-guard/sms-guard-before-phone.png) | ![Questions requires review before automatic sending](../../screenshots/issue-56-template-sms-guard/sms-guard-after-phone.png) |

[Regression and browser logs](data/question-template-action-destination.tar.gz) · [SHA-256 manifest](data/question-template-action-destination.tar.sha256.json)

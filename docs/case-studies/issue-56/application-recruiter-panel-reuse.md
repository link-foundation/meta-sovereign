# Decide whether to reuse earlier HeadHunter answers

HeadHunter can show a summary of earlier answers with two native choices.
Enable automatic reuse separately in CV Sync, the Questions unread review
controls, or with `--auto-reuse-answers=true` in the corresponding CLI flow.
The option starts off. An application in supervised or preview mode leaves the
choice to the owner.

The planner selects the affirmative choice when every displayed answer matches
an approved exact saved answer. It selects the negative choice when at least one
approved exact answer differs, even if an additional answer is unknown. With
only matching and unknown answers, the choice stays open. The text comparison
accepts ordinary capitalization, terminal punctuation, and equivalent English
or Russian yes and no. Offers containing an unfamiliar instruction, links,
duplicate choices or uncertain ownership stay open for review.

A send requires the same vacancy and pending conversation, an empty composer
(including a hidden composer), an unchanged saved-answer plan, and current
workspace consent. The shared one-use outbox records the choice separately from
the application. A native outgoing delivery marker and message identity
confirm the selection.

## Reproduce and verify

In a paced batch, confirm the application from its original filtered search.
With automatic reuse enabled, let the matched recruiter panel display a
previously answered question and the two reuse choices. On `f35d0d64`, the
native prompt stays open and the expected outgoing receipt never appears. The
same Chromium regression now confirms one affirmative choice, holds an unknown
answer for review, then confirms one negative choice after a known mismatch
appears. It preserves a hidden owner draft and the original application
delivery. Focused unread watcher tests also exercise quiet hours, opted-out
chats, changed saved answers, and the separate CLI and Lino admission.
Node and Deno each passed 95 focused checks. The independent Playwright replay
recovered exactly one native receipt at 390 px after reload, with no horizontal
overflow. It observed zero recruiter sends while the hidden owner draft was
present. All native checks use routed provider fixtures.

```sh
RUN_BROWSER_E2E=1 E2E_RECRUITER_PANEL_REUSE=1 E2E_RECRUITER_PANEL_IMMEDIATE=1 E2E_RECRUITER_PANEL_SKIP_BINDING=1 node experiments/issue-56/application-recruiter-panel-browser.mjs
```

To replay the parent, extract the evidence archive and point
`APPLICATION_RECRUITER_PANEL_PARENT` to its `parent-modules` directory. Write
the output of `git show f35d0d64:js/src/web/app.min.js` to a bundle and set
`APPLICATION_RECRUITER_PANEL_PARENT_WEB` to that path.

| Before · Reuse offered                                                                                                    | After · Positive choice delivered                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| ![The prior answer and native controls remain open](../../screenshots/application-recruiter-panel-reuse/reuse-before.png) | ![HeadHunter confirms it received the affirmative choice](../../screenshots/application-recruiter-panel-reuse/reuse-positive.png) |

[Negative choice](../../screenshots/application-recruiter-panel-reuse/reuse-negative.png) ·
[Unknown answer awaiting review](../../screenshots/application-recruiter-panel-reuse/reuse-owner-choice.png) ·
[Phone recovery](../../screenshots/application-recruiter-panel-reuse/reuse-phone.png) ·
[Source and logs](data/application-recruiter-panel-reuse.tar.gz) ·
[SHA-256 manifest](data/application-recruiter-panel-reuse.json)

[Explicit Skip](application-recruiter-panel-skip.md) has separate fixture
evidence. Authenticated provider acceptance remains open under HH08 and HH10.
[Pinned HeadHunter requirements](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/docs/requirements/README.md#run-the-application-run)

## Keep earlier pending requests available for review

The summary can start after several pending messages. On `3c545c1b`, a
recruiter could put an assignment link in an earlier message and get the
affirmative choice when the later summary matched an approved answer. The
planner only inspected part of the pending turn for destinations.

The unread watcher and the application recruiter panel now check the entire
verified pending turn for visible text and provider-supplied destinations.
Earlier questions, invitations and assignments also hold the choice when
their exact text has no corresponding question in the summary. An earlier
greeting and a question repeated in the summary still allow a verified
affirmative or negative choice.

In the Chromium fixture, the parent sent one affirmative choice while the
assignment link was present. The correction keeps both native options
visible and creates no choice outbox entry. Removing the fixture's link
allows the same affirmative choice to receive its native delivery receipt.
The same run verifies the negative receipt and confirms that the hidden
owner draft prevents writes. The focused Node tests also cover an earlier
plain-text URL, an interview question and an assessment request.
Node and Deno each passed 39 focused checks. WebKit also passed the
isolated native reuse scenario after the fixture declared UTF-8 in the
document head. Without that declaration, WebKit misdecoded the Russian
labels in the routed document. The registered WebKit group also passed both
scenarios on rerun after an intermittent exact-reply confirmation timeout.

An independent Playwright MCP check at 390 px recovered the application
delivery after reload without overflow. The fixture still recorded an open
recruiter panel, an empty owner-cleared composer, zero recruiter sends and
zero reuse outbox entries.

```sh
RUN_BROWSER_E2E=1 E2E_RECRUITER_PANEL_REUSE=1 E2E_RECRUITER_PANEL_IMMEDIATE=1 E2E_RECRUITER_PANEL_SKIP_BINDING=1 node experiments/issue-56/application-recruiter-panel-browser.mjs
```

For the before state, write
`git show 3c545c1b:js/src/automation/question-browser-reuse.js` to a file
and set `APPLICATION_RECRUITER_REUSE_PARENT` to its path. To capture both
states, set `E2E_ARTIFACT_DIR` to a separate directory for each run.

| Before · Choice sent with a pending link                                                                                       | After · Choices stay available for review                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| ![The affirmative choice is delivered while the link remains](../../screenshots/issue-56-reuse-pending-destination/before.png) | ![Both options remain visible with the earlier link](../../screenshots/issue-56-reuse-pending-destination/after.png) |

[Focused runtime and browser logs](data/reuse-pending-destination.tar.gz)

QA04 and HH10 remain open for complete provider coverage and authenticated
acceptance.

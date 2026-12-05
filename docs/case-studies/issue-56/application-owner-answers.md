# Save owner-edited HeadHunter questionnaire answers

The reference requires saving answers typed by the owner during manual review,
including popups, without refilling the form or repeatedly scrolling it. The
same review still honors the separately configured vacancy pace.
[Pinned forms requirements A5 and A9](https://github.com/konard/hh-job-application-automation/blob/fa0991b8c2d0896fb3b4be6c69947f0590094b15/docs/requirements/forms-and-chats.md#L159-L175)

## Reproduce the missing proposal

1. Open a native HeadHunter questionnaire from Jobs and keep it open for manual review.
2. Type a new answer in the questionnaire, then wait for the edit to settle.
3. Check the private answer library while the native questionnaire remains open.

The Chromium regression on the published parent `6e5c24b0` reached the full
form and failed after the new answer was missing from the library. Existing
daily-limit and explicit backup paths collected answers during deferral or
backup. The ordinary inspection left no passive observer subscribed to native
edits while the owner was still reviewing the form.

## Observe one settled edit

The browser attaches one listener to the inspected main document and checks the
native form, question identity and original control before admitting a trusted
edit. The browser sends the app an opaque wake-up signal after one second. The
app rechecks the settled value and question identity in the shared answer
writer queue before saving a private, unapproved HH proposal. The existing
writer applies the same profile contractions, deduplication and private field
policies as an explicit backup. Prefill and draft restore suspend observation.

The observer supports native text, textarea, select and choice controls in the
questionnaire task body. CAPTCHA and visible holds prevent reads. Replaced
controls, missing identities and oversized values are refused. Test mode
stays read-only for learning. Keep the form open until the edit settles when
you want it saved passively. Use the existing explicit backup before leaving
the form to capture an edit that has yet to settle.

## Verify the native paths

```sh
RUN_BROWSER_E2E=1 npm run test:e2e:job-application-owner-answers
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit npm run test:e2e:job-application-owner-answers
```

The mandatory browser group uses the production review and Lino answer store
with synthetic vacancy pages routed in the browser. Each engine observes four
private proposals in the full-form case and one in the popup case. The tests
cover a second text variant, native radio and keyboard select, same-value
deduplication, scripted input, existing exact prefill, a verification hold and
a remounted field. Both browser engines observe zero proposals in test mode.
Every case records zero provider submissions. The focused run passes 89 Node
checks and 72 checks each on Deno and Bun. [Reproduction and verification logs](data/application-owner-answers.tar.gz)

HH06 still requires hosted verification of this group and authenticated
HeadHunter acceptance, including real daily limits, custom question widgets
and the complete application workflow.

## Use a trusted selection in the browser fixture

In the hosted macOS WebKit run on `f38c3859`, pressing End on the collapsed
select left the placeholder active. The scenario failed before checking answer
learning. The fixture now shows all three native options and uses ArrowDown to
select Hybrid. The focused probe records trusted `input` and `change` events in
both engines. A scripted `selectOption` emits untrusted events and would fail to
exercise the owner-edit guard.
[Hosted failure, lines 987–1015](https://github.com/link-foundation/meta-sovereign/actions/runs/47437405835/job/145446123367#step:14:1)

All three owner-answer scenarios passed in local Chromium and Linux WebKit.
The saved proposal counts and zero-submission assertions are unchanged.
The macOS lane still needs to verify the corrected fixture.
[Probe, hosted failure excerpt and browser results](data/native-office-selection.tar.gz)

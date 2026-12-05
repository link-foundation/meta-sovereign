# Retained legacy-profile disclosure in WebKit

Published head `b0bb53aef2fd7556baabfbe6f51103659ce25ef2`, Checks run
`43695582515`, WebKit shard 2 job `132756355724` fails in the legacy-profile
scenario. The preserved complete 1,909-line job log reports a closed Question
section at line 1469 and a hidden nested Preview answer summary at lines
1470–1490. Other scenarios continue and the job reports `questions` as its
failure at line 1842. The downloaded job screenshot was verified as PNG and
viewed before diagnosis. The log proves the hidden-section failure; it does
not establish which browser navigation preserved the opening state.

The legacy scenario blindly clicks both summaries after navigation. A finite
real WebKit reproduction opens the sections, follows an identical fragment
link while verifying the document identity, then runs that actual scenario.
On the published helper its first click closes the parent and its nested
click times out. The correction uses the existing `openQuestionPreview`
helper: click a visible summary only when its section is closed. The same
retained-document reproduction then completes the actual legacy contact
import, rejected-save recovery, named-profile save and local override checks.
No timeout is increased, control forced open, assertion removed or provider
action issued. Existing disclosure tests cover closed and already-open
sections; the mandatory questions entry retains the complete legacy scenario.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit NODE_OPTIONS=--max-old-space-size=384 node experiments/issue-56/ci-legacy-disclosure-native.mjs
```

For the before run, temporarily restore only the actual published
`js/tests/helpers/e2e-question-legacy-profile.mjs` and add `--before`; restore
that file in a `finally` block. The experiment bounds the expected hidden
control failure to two seconds and always closes its owned browser/server.
The [archive](data/ci-legacy-disclosure.tar.gz) and
[manifest](data/ci-legacy-disclosure.tar.sha256.json) retain source bytes,
full hosted log, original job screenshot and finite before/after receipts.
The new published head still requires all hosted checks; this is not issue
completion evidence.

![Before: the parent is closed](../../screenshots/issue-56-ci-legacy-disclosure/before.png)
![After: actual import completes](../../screenshots/issue-56-ci-legacy-disclosure/after.png)

## Record the disclosure decision on each native node

The legacy import timed out again in [WebKit shard 9](https://github.com/link-foundation/meta-sovereign/actions/runs/47317647636/job/144991434949) on
`81be0020`. The log at lines 884–905 shows a closed parent and a hidden nested
summary, with no recorded click or toggle in the failing document. The
trace did not show whether the helper had already found the parent open.

The test trace now records the state checked by the disclosure helper and
uses the same node identity for the check, trusted click and native toggle.
It also records the parent state when the nested disclosure is checked. The
focused WebKit run completed the legacy import and saved the reviewed profile.
It recorded the closed parent on node 1, the trusted click and open toggle on
that node, then the nested check on node 2 with the parent open. This confirms
the diagnostic on a working path. The earlier hosted failure remains unexplained.

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit node experiments/issue-56/legacy-profile-browser.mjs --trace-disclosures
```

## Separate local WebKit timeout in HeadHunter Connections

The focused local WebKit Questions group on `13582600` passed the legacy
profile scenario in 8,035 ms. It later timed out at **Enter manually** in the
HeadHunter recording-import case. The locator resolved the button and stalled
while checking visibility, enabled state and layout stability. The failure
screenshot then timed out. The WebKit process had reached about 1.7 GiB of
resident memory, with 2.98 GB charged to the 3.14 GB cgroup and zero OOM kills.

The existing HeadHunter experiment can replay just the recording import.
It reached the same click timeout in isolation. Suppressing backdrop blur on
the connection cards in a second run left both timeouts in place. The
experiment records an unresolved WebKit click failure alongside the distinct
hosted legacy-profile failure.

[Isolated browser log](data/hh-recording-isolated-webkit.txt) ·
[Browser log with card blur disabled](data/hh-recording-no-card-backdrop-webkit.txt)

```sh
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit HH_HISTORY_RECORDING_ONLY=1 node experiments/issue-56/hh-history-browser.mjs
RUN_BROWSER_E2E=1 E2E_BROWSER=webkit HH_HISTORY_RECORDING_ONLY=1 node experiments/issue-56/hh-history-browser.mjs --without-card-backdrop
```

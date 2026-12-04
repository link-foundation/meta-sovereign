# Controlled HH manual sign-in

The selected private workspace/slot can now open a visible HH sign-in browser
through the foreground CLI, protected text/binary Lino routes and the common
four-language CV controls. The owner types credentials and completes CAPTCHA.
The service opens only `https://hh.ru/account/login`; it reads no login DOM,
credentials, challenge answers or cookies and performs no input or submission.
Authentication remains explicitly **unverified**, including after closing.

The default window lasts 30 minutes; CLI/API durations must be finite integers
from 1 to 1800 seconds. A saved headless policy refuses manual opening before
launch; an explicit visible override is available. The existing shared profile
resolver preserves private session cookies in the workspace. Other vacancy and
application operations cannot acquire that workspace while the window is held.

Open requests use durable IDs. Repeating an ID reads its receipt, including
after closing or restart, and never opens a replacement browser. A lost response
requires a status read. Close, native page closure, expiry, Stop and shutdown
drain issued browser work before acknowledging completion. Unconfirmed browser
closure or its durable receipt retains ownership for an explicit retry. A failed
admission write releases ownership when no browser was issued. Stop from another
service instance drains the actual workspace owner. Default-off
`MS_JOBS_BROWSER_DEBUG=1` logs state categories only.

```sh
meta-sovereign vacancies-login-open --browser-slot jobs --headless false
# Type attention, status, focus <wait-id>, or quit in the owning terminal.
# Complete sign-in manually. Ctrl+C also closes the owned browser before exit.
meta-sovereign vacancies-login-status --browser-slot jobs
```

The server exposes POST `/api/vacancies/login-open`, POST
`/api/vacancies/login-close` and read-only GET
`/api/vacancies/login-status`. Mutations retain the existing origin and method
checks. Each route uses the shared service and negotiated Lino encodings.

## Regressions and verification

The draft browser regression loses the selected slot on reload: the UI reads the
default slot and shows no window while the original manual window remains open.
`job-login-recovery-draft.py` removes only the settings persistence call,
reproduces that exact failure and restores source and bundle in `finally`.
Persisting the chosen settings before issuing Open corrects recovery even when
the response is uncertain. The actual failure log and both source hashes are
retained. The browser scenario fails before and passes afterward.

Two additional draft regressions prove premature cross-instance Stop and a
permanent reservation after failed prelaunch writes. Both fail before their
correction and pass afterward. An initial API regression also proves that the
visible-browser refusal was being replaced by a generic error; its specific
recovery code is now preserved. Fixture sequencing failures are retained
separately from product regressions.

Focused Node checks pass **37/37**: 27 new lifecycle, storage, ownership,
policy, CLI/Lino/API and four-locale controls checks, plus ten existing vacancy
reader checks. The mandatory `jobs-manual-login` native group verifies one
launch, one closure, manually entered synthetic fields, reload recovery, lost
close-response recovery without POST replay, zero provider clicks and zero page
errors. It is registered for both hosted engines; the focused local engine was
Chromium. Its browser fixture intercepts provider traffic and verifies the
requested launch mode; it does not verify an actual headed launch.

A separate `xvfb-run -a node experiments/issue-56/job-login-headed-native.mjs`
probe uses the actual browser factory, Browser Commander and **two headed
Chromium launches**. A disposable private profile retains one synthetic HTTP-only
session cookie across close/reopen; native page closure drains the owner. DNS
and direct-proxy launch guards block hostname traffic before any restored tab
can navigate, and the owned login route supplies the synthetic page. The probe
does not authenticate an account. The existing four-launch cookie/isolation
probe also passes after extracting the common test launcher.

Independent Playwright MCP opens, reloads and closes one synthetic session,
retaining `manual-mcp`, blocking vacancy reads and fitting a 390-pixel viewport
without horizontal overflow. Its final receipt reports one drained browser,
zero provider clicks and no page errors. The only console diagnostic is the
fixture's missing favicon. Browser and fixture servers were closed afterward.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 \
  js/tests/jobs-manual-login.test.js \
  js/tests/jobs-manual-login-controls.test.js js/tests/vacancy-search.test.js
RUN_BROWSER_E2E=1 npm run test:e2e:jobs-manual-login
xvfb-run -a node --max-old-space-size=384 \
  experiments/issue-56/job-login-headed-native.mjs
```

| Reload before correction                                                                   | Same slot recovered after correction                                                           |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| ![Wrong slot reports no window](../../screenshots/issue-56-jobs-login/recovery-before.png) | ![Held manual window recovered](../../screenshots/issue-56-jobs-login/manual-sign-in-open.png) |

![Independent phone verification](../../screenshots/issue-56-jobs-login/mcp-manual-sign-in-phone.png)

The [checked evidence archive](data/jobs-manual-login.tar.gz) retains focused
logs, draft failures, source snapshots, screenshot hashes and native/MCP
receipts. Scoped lint, formatting, secrets, source limits and the unchanged
6.5% duplication gate pass (6.49% duplication). New-head hosted matrices remain
required.

## Keep the profile reserved until browser closure is confirmed

Held sign-in and application review now keep the named profile lease if the
browser driver rejects close. An explicit retry reaches the same session.
Once the driver confirms closure, another service can take the slot. Finite
vacancy reads keep their existing terminal cleanup behavior.

The two regressions use separate stores and the same private profile directory.
At `01654f89`, both allowed a second service to open the slot after an injected
close refusal. The corrected owner refuses the second launch, retries closure
and lets a new owner start only after closure succeeds. Focused checks passed
on Node (56), Deno (39) and Bun (39).

The existing headed Chromium probe still closes both owned windows and carries
the synthetic session across reopen. Authentication remains unverified, with
zero provider submissions.

```sh
node --test --test-concurrency=1 --test-name-pattern='holds the profile lease' \
  js/tests/jobs-manual-login.test.js js/tests/job-application-ownership.test.js
```

[Before and after logs and source snapshots](data/jobs-held-profile-close.tar.gz) ·
[File hashes](data/jobs-held-profile-close.tar.sha256.json).

## Refuse sign-in in an existing headless browser

Start a retained headless search and then request a visible sign-in in the
same slot. On `8fdd8e18`, the sign-in service navigated that headless browser
to the login page and the CV panel reported an open sign-in window.

The slot now checks the actual launch mode before navigation. It detaches
from the headless search and saves an inactive refusal with authentication
unverified. The CV panel tells the owner to choose another slot or wait for
the current browser to close. Checking the receipt again retains that message.
Text and binary Lino requests both return HTTP 409 with
`jobs-login-retained-headless`.

The isolated Chromium probe retained the same search process and target and
observed zero sign-in navigations or provider requests. Focused Node (61),
Deno (44) and Bun (44) checks passed.

```sh
node --test --test-concurrency=1 --test-name-pattern='retained headless browser' \
  js/tests/jobs-manual-login.test.js
node experiments/issue-56/search-retention-native.mjs --login-visibility
```

| Before the check                                                                | After checking the saved refusal                                                          |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![An invisible sign-in is reported open](data/manual-login-headless-before.png) | ![The slot conflict includes recovery instructions](data/manual-login-headless-after.png) |

[Before and after logs, screenshots and source snapshots](data/manual-login-headless.tar.gz) ·
[File hashes](data/manual-login-headless.tar.sha256.json).

## Bind delayed Close to its original sign-in

Pause a Close request after it reads the first sign-in's active receipt.
Close that window independently and open another window in the same slot.
Then resume the delayed request. On `1922ba20`, the delayed Close shut the
replacement window. A request using only the slot could also return the
replacement's receipt after resolving the slot twice.

Close now resolves the receipt once, verifies the exact current owner and
checks that same owner again before cleanup. Status rechecks a saved active
receipt when its live owner has ended. The delayed Close returns the original
terminal receipt. The replacement keeps its window, draft and focus notice.

Both Lino encodings and the slot-only service call reproduce the failure on
the parent. The focused set passed 62 checks on Node and 47 each on Deno and
Bun. The native run confirmed that the first Chromium page closed and the
replacement retained the fixture draft. The fixture made zero provider
submissions.

```sh
node --test --test-concurrency=1 --test-name-pattern='delayed close|Close stays tied' \
  js/tests/jobs-manual-login.test.js js/tests/jobs-manual-login-controls.test.js
HH_LOGIN_STALE_CLOSE_CHECK=1 xvfb-run -a node --max-old-space-size=384 \
  experiments/issue-56/job-login-headed-native.mjs
```

[Before and after logs and source snapshots](data/manual-login-stale-close.tar.gz) ·
[File hashes](data/manual-login-stale-close.tar.sha256.json).

## Keep the visible browser after manual sign-in

The CV sign-in controls can offer an explicit handoff with a 1–1,440 minute
idle timeout. In the foreground CLI, pass `--keep-browser-open` and
`--browser-idle-timeout=1`, then type `keep`. Finish sign-in yourself and return
to an HH vacancy, search or résumé list with any forms and verification prompts
closed. The exact sign-in request then detaches its controller and releases
the slot for a subsequent read. Ordinary Close, cancellation and expiry still
close the browser. The held profile remains private.

On `54f95ad7`, text Lino, binary Lino and the service could open sign-in but
could not offer handoff. The regression checks exercise an exact trusted
request, refusal on sign-in or a protected page, the unchanged Close action,
and recovery after failures in detaching or saving the receipt. A repeated
handoff returns the saved receipt. Authentication remains unverified.

The isolated Chromium probe used the same headed process and tab to read
vacancies after handoff. It observed a 60-second idle timeout and no provider
requests. A subsequent read with ordinary closure removed the retained browser.
Playwright MCP confirmed that CV refused handoff from the sign-in page,
then accepted it from the search fixture and recovered the receipt on a
390-pixel viewport without horizontal overflow.

```sh
node --test --test-concurrency=1 js/tests/jobs-manual-login.test.js \
  js/tests/jobs-manual-login-controls.test.js js/tests/vacancy-search.test.js
xvfb-run -a node --max-old-space-size=384 \
  experiments/issue-56/search-retention-native.mjs --login-handoff
```

| Before                                                                              | Opted-in sign-in controls                                                                        |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ![Active sign-in with Close as its only exit](data/manual-login-handoff-before.png) | ![Active sign-in with a handoff action and an idle timeout](data/manual-login-handoff-after.png) |

![Retained receipt recovered at phone width](data/manual-login-handoff-recovered.png)

[Focused checks and browser receipts](data/manual-login-handoff.tar.gz) ·
[File hashes](data/manual-login-handoff.tar.sha256.json).

## Preserve the retained browser's idle setting

On `b47d6b96`, attempting sign-in with a retained headless search changed
its configured interval from 60 seconds to 30 minutes before sign-in was
refused. Browser Commander records the supplied idle setting when it attaches.
Sign-in now carries the saved interval through the attachment while the profile
is leased. A handoff from an existing headed browser reports that effective
interval. A fresh sign-in uses the requested interval, and a later read can
choose its own setting.

Chromium retained the original process, tab and 60-second idle value after
the headless refusal. The headed handoff retained a previously configured
120-second interval and reported it in both receipts. Fresh handoff reported
60 seconds. All three fixtures recorded zero provider requests. The focused
checks passed on Node (68), Deno (54) and Bun (54).

```sh
node --max-old-space-size=384 experiments/issue-56/search-retention-native.mjs \
  --login-visibility
xvfb-run -a node --max-old-space-size=384 \
  experiments/issue-56/search-retention-native.mjs --reuse-login-handoff
```

[Before and after logs and focused checks](data/manual-login-retained-timeout.tar.gz) ·
[File hashes](data/manual-login-retained-timeout.tar.sha256.json).

### Show the confirmed idle setting in CV Sync

On `186a78d2`, a sign-in that requested one minute could attach to a
two-minute browser. The CV panel continued to show the disabled one-minute
input, and its recovered receipt omitted the interval. The panel now shows
the confirmed setting during sign-in and after handoff. New requests still
have their own editable settings. An unconfirmed receipt omits the interval.

Run the isolated, headed fixture below and open its loopback URL at `/#/cv`.
Opt into handoff with one minute and open sign-in. The fixture preloads a
two-minute browser. Send `SIGUSR2` to the fixture PID to return its synthetic
tab to search. End sign-in with handoff and reload CV Sync. Both the active
and recovered panels should show two minutes. Stop the fixture with
`SIGTERM` to drain the retained browser.

```sh
xvfb-run -a node --max-old-space-size=384 \
  experiments/issue-56/search-retention-native.mjs --serve --reuse-login-handoff
```

| Before                                                                                     | Confirmed interval                                                                          |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| ![Disabled one-minute request during sign-in](data/manual-login-effective-idle-before.png) | ![Confirmed two-minute interval during sign-in](data/manual-login-effective-idle-after.png) |

![Confirmed two-minute interval after reload at phone width](data/manual-login-effective-idle-recovered.png)

[Focused checks and fixture logs](data/manual-login-effective-idle.tar.gz) ·
[File hashes](data/manual-login-effective-idle.tar.sha256.json).

## Return to the current sign-in window

The original CV controls showed the held window only in CV. Switching to a
different view removed the action, and the foreground terminal could only wait
for the browser to close. On published commit `03c83ec9`, the new tests find
six focused failures and Chromium gets HTTP 404 for the attention query after
opening a visible-policy test window and navigating to Settings.

Use **Show browser** from Settings, Operator or any connected view to focus the
same named window. **Later** uses the shared reminder timing. GET
`/api/vacancies/login-attention` reads only the live owner notice and uses
`Cache-Control: no-store`. POST `/api/vacancies/login-attention-focus` uses the
existing trusted-origin guard and requires the current notice ID, request ID
and named slot. Expiry, replacement, native close and unconfirmed closure
invalidate focus. A browser without a focus method still shows its active
notice. Closing at startup drains ownership when the page already reports itself
closed. The foreground CLI exposes the same commands in a terminal. A piped
invocation keeps its original start and terminal receipts and signal handling.

```sh
node --max-old-space-size=384 --test --test-concurrency=1 \
  js/tests/jobs-manual-login.test.js js/tests/jobs-manual-login-controls.test.js \
  js/tests/job-application-attention.test.js js/tests/i18n.test.js
RUN_BROWSER_E2E=1 HH_LOGIN_ATTENTION_SCREENSHOTS=after npm run test:e2e:jobs-manual-login
```

Node and Deno each pass 65 focused checks. The two Chromium scenarios verify
original manual-input and recovery behavior, then one exact focus across
Settings and Operator, zero accesses to synthetic input values, zero
submissions and successful native drain. Independent Playwright MCP repeats
those attention checks at 390 pixels. Its console records missing fixture
favicon and optional Telegram routes and zero page exceptions.

| Published parent with a live sign-in window                                                           | Current notice in Settings                                                                                     |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| ![Settings before the shared notice](../../screenshots/issue-56-hh-manual-login-attention-before.png) | ![Settings showing the current sign-in window](../../screenshots/issue-56-hh-manual-login-attention-after.png) |

![Independent phone verification of the active sign-in window](../../screenshots/issue-56-hh-manual-login-attention-mcp.png)

The [attention evidence archive](data/hh-manual-login-attention.tar.gz) contains
the six exact-parent failures, native browser traces, Playwright MCP results,
focused runtime logs and source hashes.

HH01 remains **unfinished**. The complete pinned workflow, native desktop
notification actions and authenticated provider acceptance still require evidence.
The issue inventory remains 88 verified and 30 unfinished. PR57 remains draft
and unmerged.

## Identify why the sign-in window ended

The previous owner watched only the page close event. A renderer crash left
attention active until another event arrived. A browser connection loss that
closed the page first was recorded as an ordinary close. The owner now clears
attention immediately and records a distinct crash or disconnection receipt.
A plain page close has a 100 millisecond interval to receive a more specific
connection event. Every terminal receipt leaves authentication unverified.

Two focused tests reproduce the failure on `d8aaf701` and pass after the change.
The 35 focused checks pass on Node, Deno and Bun, including both Lino encodings
and four UI locales. An owned headed Chrome fixture verifies ordinary page
closure, an actual renderer crash and actual Playwright transport disconnection.
The fixture serves the sign-in page locally and records zero provider submissions.

```sh
node --test --test-concurrency=1 js/tests/jobs-manual-login.test.js \
  js/tests/jobs-manual-login-controls.test.js
ulimit -c 0
HH_LOGIN_TERMINATION_CHECK=1 xvfb-run -a node experiments/issue-56/job-login-headed-native.mjs
```

At a 390-pixel viewport, Playwright MCP verified that a refreshed crash receipt
names the crash, keeps authentication unverified and lets the owner reopen the
sign-in window. The fixture recorded zero page exceptions. Its console showed
a missing favicon and a closed event stream during fixture shutdown.

| Previous receipt                                                                                            | Crash receipt                                                                                              |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| ![Generic closed receipt on a phone](../../screenshots/issue-56-jobs-login/renderer-crash-before-phone.png) | ![Renderer crash receipt on a phone](../../screenshots/issue-56-jobs-login/renderer-crash-after-phone.png) |

[Parent failures, native and browser evidence](data/manual-login-browser-exit.tar.gz) ·
[File hashes](data/manual-login-browser-exit.tar.sha256.json).

## Preserve browser termination during sign-in startup

The sign-in owner previously installed its browser listeners after navigation
and the open receipt. Closing the only tab while Chrome was loading the sign-in
page returned an active browser receipt. A renderer crash during a pending
receipt write also appeared active to a concurrent status reader. Browser
Commander can resolve with an interrupted navigation result, which the owner
previously treated as ready.

The owner now watches browser events before navigation and reports startup
termination with the same states as an established window. Pending writes
remain in the opening state until sign-in is ready. A structured navigation
failure uses a generic message that omits the native diagnostic details. The
owner releases the slot after acknowledged cleanup, and all terminal receipts
keep authentication unverified.

Four focused tests failed on `730ac0b2`. Node, Deno and Bun each pass all 39
focused login checks, including both Lino encodings and four UI locales. An
owned headed Chrome fixture closes its only tab during the intercepted
sign-in navigation. The parent returned `browser-open`; the corrected run
returns `disconnected` with the slot inactive. The local fixture serves the
sign-in page and records zero submissions.

```sh
node --test --test-concurrency=1 js/tests/jobs-manual-login.test.js \
  js/tests/jobs-manual-login-controls.test.js
ulimit -c 0
HH_LOGIN_STARTUP_CLOSE_CHECK=1 xvfb-run -a node experiments/issue-56/job-login-headed-native.mjs
```

[Exact-parent and corrected evidence](data/manual-login-startup-termination.tar.gz)

## Stop while a sign-in or vacancy document loads

The login and application owners checked cancellation before and after Browser
Commander navigation. They omitted the signal from navigation itself. A pending
provider document kept Stop waiting and held the workspace slot.

Both owners now pass the workspace signal to Browser Commander. The login
owner closes the window and records a cancelled receipt with authentication
unverified. Application review records an interrupted receipt before any form
action. Each owner keeps the slot until cleanup finishes.

Two focused cases fail on `5b7652d3` and pass after the change. All 49 focused
checks pass on Node, Deno and Bun. The owned headed Chrome fixture holds the
fixed sign-in route open. Before the fix, Stop was still waiting when the
fixture released the route after three seconds. After the fix, Stop finishes
while the route is held. Chrome closes, the receipt is inactive and the fixture
reports zero submissions.

```sh
node --test --test-concurrency=1 --test-name-pattern='Stop interrupts' \
  js/tests/jobs-manual-login.test.js js/tests/job-application-ownership.test.js
ulimit -c 0
HH_LOGIN_STARTUP_STOP_CHECK=1 xvfb-run -a node experiments/issue-56/job-login-headed-native.mjs
```

[Parent failures and corrected evidence](data/jobs-stop-browser-navigation.tar.gz) ·
[File hashes](data/jobs-stop-browser-navigation.tar.sha256.json).

## Stop while recovering a questionnaire’s vacancy context

Opening a direct questionnaire saves the actual owner answers before visiting
the vacancy for missing context. The same workspace signal now reaches both
the vacancy navigation and the return to the questionnaire. Stop closes the
browser once and retains the acknowledged draft for explicit recovery.

Two fixtures on `97098c78` hold either navigation and reproduce the missing
signal. With the signal passed through, neither case enters or submits an
application. The saved draft retains the owner answer and cover letter.
All 22 focused checks pass on Node, Deno and Bun.

[Both navigation cases and source evidence](data/application-stop-context-navigation.tar.gz) ·
[File hashes](data/application-stop-context-navigation.tar.sha256.json).

## Expire while the sign-in window is opening

The recorded login deadline now applies during browser setup and sign-in
navigation. Expiry aborts the active operation and closes any issued session
before it acknowledges the `expired` receipt and releases the workspace slot.
That receipt remains `unverified` and reopening its request ID reads the
stored result.

Two deterministic tests hold browser setup or the sign-in document, advance
the clock by one second, and check the active signal and final receipt. The
parent had no deadline armed during setup and left the navigation signal
active after the timer fired. The corrected behavior drains an issued browser
once in both cases and skips navigation if setup outlasts the deadline.
All 42 focused checks pass on Node, Deno and Bun.

```sh
node --test --test-concurrency=1 js/tests/jobs-manual-login.test.js js/tests/jobs-manual-login-controls.test.js
```

[Before and after logs](data/manual-login-deadline.tar.gz) ·
[File hashes](data/manual-login-deadline.tar.sha256.json).

The headed Chromium probe holds the intercepted sign-in GET open while its
injected deadline fires. It observes an expired, inactive receipt and the
closed native page before releasing the GET. It records zero submissions.

```sh
HH_LOGIN_STARTUP_EXPIRY_CHECK=1 xvfb-run -a node experiments/issue-56/job-login-headed-native.mjs
```

[Headed browser receipt](data/manual-login-deadline-headed.tar.gz) ·
[File hash](data/manual-login-deadline-headed.tar.sha256.json).

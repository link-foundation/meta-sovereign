# Keep an open résumé draft during workplace preparation

The workplace preparation guard on `fa3a36d1` recognized the About and
workplace editors by their known selectors. An open contact form on the résumé
overview passed that guard. Choosing **Prepare description** navigated to the
workplace list and then to the reviewed workplace. This replaced the unsaved
contact draft. A separate service test reproduced navigation away from the
owner's new page during the asynchronous opening checks.

Workplace preparation now checks for visible editable controls in the résumé's
main content, including contact form inputs and open native dialogs. The check
reads DOM attributes and visibility. It does not read the draft's values. Both
pre-navigation checks require the starting URL. List inspection requires the
reviewed list URL before and after each read. A draft or changed page stops the
request and leaves the existing tab under the owner's control. The CV panel
recovers the failed preparation receipt after a reload.

## Reproduce

In the isolated browser fixture, edit the Phone field on the résumé overview
and request **Prepare description** for record 123. The original code opens the
workplace. The revised code reports `jobs-cv-draft` with the original tab and
input intact, zero navigation from the overview, zero field reads by the
preparation and zero native Saves.

```sh
node --test --test-concurrency=1 js/tests/cv-workplace-open.test.js
RUN_BROWSER_E2E=1 node experiments/issue-56/cv-workplace-draft-browser.mjs --existing-controls
```

Chromium and WebKit pass the contact-draft regression. The ordinary workplace
control check covers list hydration, successful preparation of a draft for the
exact record, and refusal of ambiguous controls. Node, Deno and Bun each pass
20 focused checks, including the native guard's shared preparation callers.
Separate Playwright MCP verification at 390 pixels observes one POST, the
restored receipt, no horizontal overflow and no page exceptions. Chromium
logs a missing fixture favicon and one cache write error on reload.

| Published parent after preparation                                                                                       | Revised path after the same preparation                                                                        |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| ![Native workplace editor replaced the overview and its draft](../../screenshots/issue-56-cv-workplace-draft/before.png) | ![The overview still shows the owner's contact draft](../../screenshots/issue-56-cv-workplace-draft/after.png) |

![The CV panel explains the draft hold after a phone-width reload](../../screenshots/issue-56-cv-workplace-draft/mcp-phone.png)

[Focused runs and source hashes](data/cv-workplace-draft-navigation.tar.gz)
· [File manifest](data/cv-workplace-draft-navigation.tar.sha256.json).

## Dedicated experience and alias profiles

The Experience, Alias Editor and Alias Export jobs also inspect an existing tab
before navigating. On their parent commit, `221589d3`, a contact form on the
overview passed their narrower check, and the first job reached its callback in
a different native document. These profiles now share the editable-control
selectors with workplace preparation. Their sign-in and challenge screens keep
the manual sign-in flow.

```sh
RUN_BROWSER_E2E=1 node experiments/issue-56/cv-workplace-draft-browser.mjs --dedicated
```

In Chromium and WebKit, all three jobs return `jobs-cv-draft`, detach their own
controller and leave the original Phone input and URL in place. The normal
resume export still captures both requested snapshots. HH16 still requires
authenticated HeadHunter evidence and coverage of the remaining native
navigation paths.

[Focused runs and source hashes](data/cv-dedicated-draft-navigation.tar.gz)
· [File manifest](data/cv-dedicated-draft-navigation.tar.sha256.json).

## Keep edits opened during a paired résumé export

The export-only profile on `eba8d357` checked the tab when it attached.
Publishing the pair size and publishing the first verified export both yield
to the owner. In those two gaps, opening the Phone editor still let the next
navigation replace the unsaved draft. Both original runs exported both
résumés and lost the form.

Each dedicated export now confirms the exact source URL and inspects the open
tab immediately before issuing its navigation. A changed document, a second
tab, open editing controls, or an active sign-in or verification screen stops
the export. The export returns `jobs-cv-draft` and detaches its controller from
the owner's browser. The previous verified artifact remains available if the
owner opened the draft after the first export. The initial dedicated profile
also rechecks the sign-in state before switching away from an already open
page. If a verification screen appeared after admission, it leaves that
screen available and reports `jobs-cv-login-required`.

```sh
RUN_BROWSER_E2E=1 node experiments/issue-56/dedicated-resume-export-browser.mjs
RUN_BROWSER_E2E=1 node experiments/issue-56/dedicated-resume-export-browser.mjs --control
node --test --test-concurrency=1 js/tests/jobs-browser-profile.test.js
```

The Chromium and WebKit fixtures preserve the original URL and Phone field.
The case that edits the list stops before the first download and publishes no
artifact. The case that edits the first résumé confirms exactly one download
and one durable artifact. The normal Chromium control confirms both
language-tagged snapshots and leaves the separate Jobs tab in place. The
verification-screen test counts the actual navigation calls before and after
the change. These fixtures use synthetic documents and do not reach
authenticated HeadHunter.

| Parent after opening a draft between exports                                                                             | Revised export leaves the native draft in place                                                                   |
| ------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| ![The second résumé replaced the first résumé and its Phone editor](../../screenshots/issue-56-hh-pair-draft/before.png) | ![The first résumé still shows the owner's draft Phone field](../../screenshots/issue-56-hh-pair-draft/after.png) |

[Focused logs and source hashes](data/hh-pair-draft.tar.gz)
· [File manifest](data/hh-pair-draft.tar.sha256.json).

## Keep a contact draft when reusing the Jobs slot

The shared Jobs slot on `fdb45009` treated the résumé list as replaceable
when a contact form only had inputs. Chromium admitted a new read while the
Phone draft was open. The read could then replace that tab. On the exact
HeadHunter résumé-list URL, admission now checks the same visible editing
controls as the dedicated CV profiles. The existing refusal detaches the
incoming controller and releases its lease.

```sh
RUN_BROWSER_E2E=1 node experiments/issue-56/retained-resume-draft-browser.mjs
node --test --test-concurrency=1 js/tests/job-search-retention.test.js js/tests/jobs-browser-profile.test.js
```

Chromium and WebKit return `jobs-browser-in-use` with the original URL and
Phone field intact. After the owner dismisses the form, the same browser can
serve a new read. All 29 focused retention and profile tests pass.

[Focused logs and source hashes](data/retained-resume-draft.tar.gz)
· [File manifest](data/retained-resume-draft.tar.sha256.json).

## Preserve a draft during an export in the retained Jobs slot

The ordinary paired export could also replace an owner draft after its initial
slot check. On `1876f35a`, the Chromium fixture opened the Phone editor after the
first download. The export navigated to the second résumé, lost the draft and
called the browser's close operation.

When an ordinary export reuses a browser, it now checks the owner tab before
each navigation. If the owner opened a form, the export stops with
`jobs-cv-draft`, keeps any previously verified download, and detaches the
controller. Cleanup also detaches from a reused browser when it finds another
tab or cannot verify that the résumé page is safe to close. An uninterrupted
pair still publishes two exports and closes normally.

```sh
RUN_BROWSER_E2E=1 node experiments/issue-56/dedicated-resume-export-browser.mjs --retained
RUN_BROWSER_E2E=1 node experiments/issue-56/dedicated-resume-export-browser.mjs --retained --control
```

Chromium and WebKit fixtures verify the form after the list and after the first
export, with zero and one verified downloads respectively. Both also verify the
uninterrupted pair. The browser fixtures use intercepted responses and a
controlled browser connection. Authenticated HeadHunter verification remains
open.

[Draft lost before the fix](../../screenshots/issue-56-hh-retained-export-draft/before.png)
· [Draft preserved after the fix](../../screenshots/issue-56-hh-retained-export-draft/after.png).

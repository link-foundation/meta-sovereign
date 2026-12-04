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

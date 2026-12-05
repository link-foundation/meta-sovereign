# Open the shared app from the GitHub Pages project site

The Pages build serves the shared React app directly at `/app/` under a GitHub Pages project URL. The download landing page opens this route. The project root and the `/app/` route load the same versioned React bundle and styles. The browser-only notice links back to the download page for the current Pages project, including forks.

## Reproduce the route failure

1. Build the previous Pages artifact and serve it under a project path such as `/meta-sovereign/`. The project root and `/download/` respond with HTTP 200. A request to `/app/` receives HTTP 404. The fallback HTML references assets relative to the missing route, so the React app fails to initialize.
2. Build the updated artifact, open `/meta-sovereign/download/`, and select **Open app**. The browser opens `/meta-sovereign/app/` with HTTP 200, loads the shared interface and points the desktop download link back to the same Pages project.
3. Repeat with a 390-pixel viewport. The app initializes without horizontal overflow or browser errors.

`js/tests/build-pages.test.js` covers the built directory, versioned scripts and styles, manifest, discovery script, local skip link and landing link. `js/tests/web-mode.test.js` verifies the download URL at a fork's nested app path. The Pages browser job checks that the direct app path responds successfully and uses both the opt-in local UI and default API-only server. It retains WebKit coverage of the project root.

Playwright MCP reproduced the failure against the previous static artifact, then checked the HTTP status, navigation and hydrated UI against the updated artifact on an isolated fixture. The local browser-commander run stopped at browser startup because the container's Chromium sandbox was unavailable. The production URL remains pending deployment of this branch's Pages artifact. Native startup evidence is recorded separately in [the unsigned startup results](dependency-updates.md#verify-startup-without-a-signing-account).

| Before                                                                      | After                                                                                       | Mobile                                                                             | Download landing                                                                                     |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Missing app route](../../screenshots/issue-56-pages-app-entry/before.png) | ![React app at the project app route](../../screenshots/issue-56-pages-app-entry/after.png) | ![App at a narrow viewport](../../screenshots/issue-56-pages-app-entry/mobile.png) | ![Download landing with the Open app action](../../screenshots/issue-56-pages-app-entry/landing.png) |

[Verification archive](data/pages-app-entry.tar.gz) and [SHA-256 manifest](data/pages-app-entry.tar.sha256.json) preserve the local results and relevant source files.

## Validate links before the Pages build

The [source link check on `b3e90a41`](https://github.com/link-foundation/meta-sovereign/actions/runs/47492859829/job/145589320739) found that the download HTML linked to `../app/` before that directory existed. The [built artifact passed](https://github.com/link-foundation/meta-sovereign/actions/runs/47492859887) because the Pages build created the directory. The source fallback now points to the checked-in React entry. The build rewrites that fallback to `../app/` in the published copy.

The focused regression failed against the earlier source and passed with the repair. It checks that the fallback resolves in the checkout and still opens the canonical app route in the published HTML. The direct offline Lychee check of the source download page reported zero errors.

[Link repair verification archive](data/pages-source-link.tar.gz) and [SHA-256 manifest](data/pages-source-link.tar.sha256.json) preserve the hosted link report and the focused results.

## Production and pull request status

On December 5, 2026, the production project root responded with HTTP 200
and the direct app path responded with HTTP 404. The Pages workflow deploys
from the default branch and builds a separate artifact on pull requests.
The [Pages workflow for `f49e5223`](https://github.com/link-foundation/meta-sovereign/actions/runs/47497361935)
passed the pull request artifact check. R-AA18 still requires publication and
the deployed functional check. [Production project root](https://link-foundation.github.io/meta-sovereign/)

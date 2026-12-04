# Browser controller lifecycle diagnostics

The pinned HeadHunter reference distinguishes app-requested closure, page
crashes, target loss and connection loss. That distinction matters when a
visible sign-in window disappears while the account state is still unverified.
The shared browser factory previously supplied process-close diagnostics only
for persistent browsers. Its controller had no correlated events for page
closure, crash, disconnection or detach.

Set `MS_BROWSER_LIFECYCLE_DEBUG=1` in the environment of the process that
opens the browser. The shared factory writes a fixed set of JSON events to
that process's stderr. An opaque identifier groups each controller's events
and each event appears at most once per controller. The trace distinguishes
the release request, its outcome and browser events observed in between.
A page-close observation by itself leaves its cause unknown. Events omit
URLs, profile paths, native target IDs, page contents and error messages.
Listeners are installed only when enabled and removed during release.

The focused regression expects nine events across a lost page and a detached
controller. It observes zero events on the published parent. The updated
factory passes 28 focused Node checks, including the default-off case, repeated
page events, listener cleanup and existing profile and persistent process
controls. The new regression also passes on Deno and Bun. In the first native
probe, Playwright supplied a context and the
event arrived through its parent browser connection. Using that connection
records the disconnection in the follow-up fixture. The trace also shows one
startup page closure followed by the app's close request and only then by a
browser disconnection. The app kept the initial `closed` state. The startup
fixture leaves a second blank tab open to isolate the page-close event from a
browser shutdown, and separately checks an explicit disconnection after opening.

```sh
MS_BROWSER_LIFECYCLE_DEBUG=1 HH_LOGIN_TERMINATION_CHECK=1 \
  HH_LOGIN_STARTUP_CLOSE_CHECK=1 xvfb-run -a node \
  experiments/issue-56/job-login-headed-native.mjs
```

The fixture uses five private headed Chromium launches with synthetic
responses, visible owner-driven closure, a native crash, disconnection and
page closure during startup. The sign-in receipt remains unverified and the
fixture submits zero provider requests. See the [archived logs](data/browser-session-lifecycle.tar.gz).
HH01 still requires the retained browser workflow, full trace coverage,
native notifications and authenticated acceptance.

## Hosted follow-up

- The [older WebKit shard 4](https://github.com/link-foundation/meta-sovereign/actions/runs/47373881436/job/145191649329)
  failed the bilingual Save recovery test at log lines 1154–1182. The test
  checked Close while its application status request was pending. The
  revised test holds that request explicitly, observes the disabled action,
  then releases it and waits for Close to be enabled.
- The [newer WebKit shard 9](https://github.com/link-foundation/meta-sovereign/actions/runs/47387164935/job/145234149014)
  passed at `43cf4e49`, including the application batch, native résumé
  verification, CV Save watch and cached VK data. This run used fixture
  providers. The older batch and VK failures did not recur on that shard.
- The [documentation job](https://github.com/link-foundation/meta-sovereign/actions/runs/47387164935/job/145231205548)
  failed at log lines 251–256 because the issue plan had 2,529 lines against
  a 2,500-line limit. The [December entries](PLAN-december.md) now live in a
  linked companion file. Both CI documentation commands passed locally.
- [WebKit shard 4](https://github.com/link-foundation/meta-sovereign/actions/runs/47387164935/job/145234149627)
  passed the bilingual Save recovery on `43cf4e49`. The next
  [documentation job](https://github.com/link-foundation/meta-sovereign/actions/runs/47392656766/job/145253208966)
  passed on `6e5c24b0` after the plan split.

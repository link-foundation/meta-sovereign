# Shared progress controls

Attachment transfers, chat exports, account data exports, and channel boosts
already shared the local `ProgressBar`. It drew and labelled its own progress
element. The shared Link Foundation UI control also handles both measured and
unknown amounts, so these four callers can use its state and ARIA behavior.

The React wrapper mounts `progress` from `@link-foundation/ui-components` 0.7.0
through `@link-foundation/ui-react` 0.1.1. A store update changes the accessible
name and value together on the mounted element. The existing app styles keep the
4, 6, and 8 pixel track heights, immediate numeric updates, contrast, and
reduced-motion behavior. The app still computes transfer percentages from byte
counts and reserves 100% for measured completion.

## Browser and runtime evidence

- Five focused tests pass on Node and Deno. They cover precise percentages, accessible values,
  unknown counts, distinct label associations, and literal label text.
- The Chromium and WebKit progress fixtures check fill geometry and contrast
  across five skins in both light and dark modes. The production attachment
  fixture verifies the 68% provider value under the app's content security policy
  and completes the simulated send in both engines.
- Playwright MCP mounted the four callers' shared display states at 420 × 520
  CSS pixels. The same progressbar remained mounted as the upload changed from
  68% to a confirmation with no `aria-valuenow` and then to 88%. The before and
  after captures had the same SHA-256. [Before](../../screenshots/issue-56-shared-progress/before.png) · [After](../../screenshots/issue-56-shared-progress/after.png)

The two fixture commands print different localhost URLs. Open both in a
browser with reduced motion enabled and use **Advance transfer** in each view.

```sh
node experiments/issue-56/shared-progress-fixture.mjs a8f00c6f
node experiments/issue-56/shared-progress-fixture.mjs
node --test --test-concurrency=1 js/tests/progress-bar.test.js
deno test --no-lock --allow-read --allow-env js/tests/progress-bar.test.js
RUN_BROWSER_E2E=1 node js/tests/e2e-progress-browser.mjs
RUN_BROWSER_E2E=1 node js/tests/e2e-attach-browser.mjs
```

## Public import size

Esbuild 0.28.2 produced an 8,441,315-byte app bundle, up 184,529 bytes from
`a8f00c6f`. The gzip increase was 57,948 bytes. The public controls export
includes unrelated control renderers in a build that uses only `progress`.
The standalone control experiment measured 194,459 bytes with that export
and 85,239 bytes with the internal single-kind module. The app uses the public
package interface. [Upstream reproduction](https://github.com/link-foundation/ui/issues/307)

Run `node experiments/issue-56/shared-progress-bundle.mjs` after building the
web bundle to reproduce the measurements. [Validation logs](data/shared-progress.tar.gz)

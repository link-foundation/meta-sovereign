import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';

const [server, parentBundle] = process.argv.slice(2);
const base = new URL(server);
assert.equal(base.hostname, '127.0.0.1');
const screenshotDir = resolve(
  'docs/screenshots/issue-56-vacancy-pending-status'
);

const verify = async (
  page,
  { base, parentBundle, screenshotDir, tutorial }
) => {
  await page.setViewportSize({ width: 860, height: 680 });
  await page.addInitScript(({ key, version }) => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      key,
      JSON.stringify({ off: true, v: version })
    );
  }, tutorial);
  const captures = [];
  for (const stage of ['before', 'after']) {
    let release;
    const held = new Promise((resolve) => {
      release = resolve;
    });
    const status = '**/api/vacancies/login-status?*';
    const bundle = (route) =>
      route.fulfill({ path: parentBundle, contentType: 'text/javascript' });
    const wait = async (route) => {
      await held;
      await route.continue();
    };
    if (stage === 'before') {
      await page.route('**/app.min.js', bundle);
    }
    await page.route(status, wait);
    try {
      // Use distinct document URLs so each capture loads the requested bundle.
      await Promise.all([
        page.waitForRequest(status, { timeout: 10000 }),
        page.goto(`${base}?status-capture=${stage}#/cv`),
      ]);
      const field = page.locator('[data-vacancy-field="query"]');
      const search = page.locator('[data-vacancy-action="search"]');
      await field.waitFor();
      const editable = await field.isEnabled();
      const searchBlocked = await search.isDisabled();
      if (stage === 'after') {
        await field.focus();
        await field.pressSequentially('Python');
      }
      const value = await field.inputValue();
      const focused = await field.evaluate(
        (input) => document.activeElement === input
      );
      await page
        .locator('[data-vacancies] fieldset')
        .first()
        .screenshot({
          path: `${screenshotDir}/${stage}.png`,
        });
      const capture = { stage, editable, searchBlocked, value, focused };
      if (
        editable !== (stage === 'after') ||
        !searchBlocked ||
        (stage === 'after' && (value !== 'Python' || !focused))
      ) {
        throw new Error(JSON.stringify(capture));
      }
      captures.push(capture);
      const completed = page.waitForResponse(status, { timeout: 10000 });
      release();
      await completed;
    } finally {
      release();
      await page.unroute(status, wait);
      if (stage === 'before') {
        await page.unroute('**/app.min.js', bundle);
      }
    }
  }
  return captures;
};

const configuration = {
  base: base.href,
  parentBundle: resolve(parentBundle),
  screenshotDir,
  tutorial: { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION },
};
process.stdout.write(
  `async (page) => (${verify})(page, ${JSON.stringify(configuration)})\n`
);

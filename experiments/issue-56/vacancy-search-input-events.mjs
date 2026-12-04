import { decodeWire } from '../../js/src/transport/lino.js';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';

const capture = async (browser, method) => {
  const fixture = await vacancyBrowserFixture(browser);
  const { page, base } = fixture;
  try {
    await page.addInitScript(() => {
      globalThis.vacancyInputEvents = [];
      for (const type of [
        'focusin',
        'beforeinput',
        'input',
        'change',
        'keydown',
      ]) {
        document.addEventListener(
          type,
          (event) => {
            const key =
              event.target.dataset?.vacancyField ??
              event.target.dataset?.discoveryField;
            if (key) {
              globalThis.vacancyInputEvents.push([
                type,
                key,
                event.target.value,
              ]);
            }
          },
          true
        );
      }
    });
    let sent;
    await page.route('**/api/vacancies/discovery-start', async (route) => {
      sent = decodeWire(route.request().postData()).query;
      await route.fulfill({ json: { ok: false, code: 'fixture-only' } });
    });
    await page.goto(`${base}/#/cv`);
    const query = page.locator('[data-vacancy-field="query"]');
    if (method === 'paired') {
      await query.evaluate((node) => {
        const resume = document.querySelector('[data-vacancy-field="resume"]');
        const setValue = Object.getOwnPropertyDescriptor(
          globalThis.HTMLInputElement.prototype,
          'value'
        ).set;
        // Simulate two components committing input in one browser event cycle.
        for (const [field, value] of [
          [node, 'Python'],
          [resume, 'owned-resume'],
        ]) {
          setValue.call(field, value);
          field.dispatchEvent(new globalThis.Event('input', { bubbles: true }));
        }
      });
    } else if (method === 'keys') {
      await query.click();
      await query.pressSequentially('Python');
    } else {
      await query.fill('Python');
    }
    await page.locator('[data-discovery-field="maxPages"]').fill('1');
    const response = page.waitForResponse('**/api/vacancies/discovery-start');
    await page.locator('[data-discovery-action="start"]').click();
    await response;
    const after = await query.inputValue();
    const events = await page.evaluate(() => globalThis.vacancyInputEvents);
    return { after, sent, events };
  } finally {
    await fixture.close();
  }
};

await runBrowserScenarios('vacancy-query-input-events', [
  async function compareInputMethods(browser) {
    const results = [];
    for (const method of ['fill', 'keys', 'paired']) {
      results.push({ method, ...(await capture(browser, method)) });
    }
    return results;
  },
]);

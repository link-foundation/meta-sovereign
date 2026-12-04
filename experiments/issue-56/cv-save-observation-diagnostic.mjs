import assert from 'node:assert/strict';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { waitForCvSaveObservation } from '../../js/tests/helpers/e2e-cv-prepare-recovery.mjs';
import { cvPrepareBrowserFixture } from './cv-prepare-browser-fixture.mjs';

const verifyRefusedObservation = async (browser) => {
  assert.equal(process.env.CI_CV_WORKPLACE_DEBUG, '1');
  const fixture = await cvPrepareBrowserFixture(browser, {
    managedEditor: true,
  });
  const { page, counters } = fixture;
  const errors = [];
  const report = console.error;
  try {
    await page.route('**/api/vacancies/cv-prepare', (route) =>
      route.fulfill({
        status: 409,
        json: { code: 'jobs-cv-conflict', error: 'Fixture detail omitted' },
      })
    );
    await page.goto(`${fixture.base}/#/cv`);
    const panel = page.locator('[data-cv-preparation]');
    await panel.locator('[data-cv-prepare-open-editor]').check();
    console.error = (...args) => errors.push(args);
    await assert.rejects(
      waitForCvSaveObservation({
        page,
        button: panel.locator('[data-cv-prepare-change="en:about"]'),
        receipt: panel.locator('[data-cv-preparation-state="awaiting-save"]'),
        counters,
        timeout: 1000,
      }),
      { name: 'TimeoutError' }
    );
    const [, encoded] = errors.find(
      ([label]) => label === '[cv-save-observation]'
    );
    const diagnostic = JSON.parse(encoded);
    assert.deepEqual(
      diagnostic.requests.find(({ operation }) => operation === 'cv-prepare'),
      { operation: 'cv-prepare', status: 409, code: 'jobs-cv-conflict' }
    );
    assert.equal(diagnostic.attached, 0);
    assert.equal(encoded.includes('Fixture detail omitted'), false);
    return diagnostic;
  } finally {
    console.error = report;
    await fixture.close();
  }
};

await runBrowserScenarios('cv-save-observation-diagnostic', [
  verifyRefusedObservation,
]);

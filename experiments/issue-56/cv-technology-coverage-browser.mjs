import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  completeCvTechnologyFixture,
  recordCoverageFixtureSave,
} from './cv-technology-fixture.mjs';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';

const screenshots = 'docs/screenshots/issue-56-cv-technology-coverage';

await runBrowserScenarios('cv-technology-coverage', [
  async (browser) => {
    const data = await completeCvTechnologyFixture();
    try {
      const fixture = await vacancyBrowserFixture(browser, {
        exports: { service: () => ({ artifactRoot: data.artifactRoot }) },
      });
      try {
        const { page, store } = fixture;
        const view = page.locator('[data-cv-technology-review]');
        const coverage = view.getByText(
          'Both saved exports already cover the reviewed technologies.',
          { exact: true }
        );
        await page.setViewportSize({ width: 390, height: 1100 });
        for (const row of data.rows) {
          await store.put(row);
        }
        await page.goto(`${fixture.base}/#/cv`);
        for (const { language, exportId, hash } of data.receipts) {
          await view
            .locator(`[data-cv-technology-export="${language}"]`)
            .selectOption(`${exportId}:${hash}`);
        }
        await view.locator('[data-cv-technology-action="generate"]').click();
        await coverage.waitFor();
        const { review } = await store.get('jobs-cv-technology-review:jobs');
        assert.equal(review.report.complete, true);
        await recordCoverageFixtureSave(store, review);
        const before = process.argv.includes('--before');
        if (!before) {
          await page.evaluate(() =>
            document.dispatchEvent(new globalThis.Event('visibilitychange'))
          );
          await view.locator('[data-cv-technology-refresh-required]').waitFor();
          assert.equal(await coverage.count(), 0);
        }
        await page.reload();
        const refresh = view.locator('[data-cv-technology-refresh-required]');
        await refresh.waitFor();
        const plan = view.locator('[data-cv-technology-plan]');
        await plan.locator('[data-cv-technology-coverage]').waitFor();
        await refresh.evaluate((node) =>
          globalThis.scrollBy(0, node.getBoundingClientRect().top - 85)
        );
        await mkdir(screenshots, { recursive: true });
        await page.screenshot({
          path: join(screenshots, before ? 'before.png' : 'after.png'),
        });
        assert.equal(
          await coverage.count(),
          0,
          'Previous coverage must not be presented as current after a verified native Save'
        );
        console.log(
          JSON.stringify({
            completeBeforeSave: true,
            refreshRequired: true,
            staleCoverageClaim: false,
            historicalEvidenceRetained: true,
          })
        );
      } finally {
        await fixture.close();
      }
    } finally {
      await data.close();
    }
  },
]);

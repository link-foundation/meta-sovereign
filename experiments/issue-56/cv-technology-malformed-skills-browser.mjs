import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  cvTechnologyFixture,
  malformedSkillsCv,
} from './cv-technology-fixture.mjs';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { fingerprintTechnologyReview } from '../../js/src/jobs/cv-technology-result.js';
import { createVacancyService } from '../../js/src/jobs/service.js';

const screenshots = 'docs/screenshots/issue-56-cv-technology-malformed-skills';

const seedLegacyReview = async (data, store) => {
  const service = createVacancyService(data);
  try {
    const catalog = await service['technology-catalog']();
    const { review } = await service['technology-review']({
      ...data.input,
      revision: catalog.revision,
    });
    const { fingerprint, ...record } = review;
    const legacy = await fingerprintTechnologyReview({
      ...record,
      report: { ...record.report, complete: true },
    });
    assert.notEqual(legacy.fingerprint, fingerprint);
    await store.put({
      id: 'jobs-cv-technology-review:jobs',
      version: 1,
      review: legacy,
    });
  } finally {
    await service.stop();
  }
};

await runBrowserScenarios('cv-technology-malformed-skills', [
  async (browser) => {
    const data = await cvTechnologyFixture({ sourceCv: malformedSkillsCv });
    try {
      const fixture = await vacancyBrowserFixture(browser, {
        exports: { service: () => ({ artifactRoot: data.artifactRoot }) },
      });
      try {
        const { page, store } = fixture;
        const view = page.locator('[data-cv-technology-review]');
        await page.setViewportSize({ width: 390, height: 1100 });
        for (const row of data.rows) {
          await store.put(row);
        }
        const before = process.argv.includes('--before');
        const legacy = before || process.argv.includes('--legacy');
        if (legacy) {
          await seedLegacyReview(data, store);
        }
        await page.goto(`${fixture.base}/#/cv`);
        if (!legacy) {
          for (const { language, exportId, hash } of data.receipts) {
            await view
              .locator(`[data-cv-technology-export="${language}"]`)
              .selectOption(`${exportId}:${hash}`);
          }
          await view.locator('[data-cv-technology-action="generate"]').click();
        }
        await page.locator('[data-cv-technology-evidence="current"]').waitFor();
        const rawInventory = view.locator('[data-cv-technology-raw]');
        await rawInventory.locator('summary').click();
        await rawInventory.evaluate((node) =>
          node.scrollIntoView({ block: 'center', behavior: 'instant' })
        );
        if (before || !legacy) {
          await mkdir(screenshots, { recursive: true });
          await page.screenshot({
            path: join(screenshots, before ? 'before.png' : 'after.png'),
          });
        }
        assert.equal(
          await view
            .getByText(
              'Both saved exports already cover the reviewed technologies.',
              { exact: true }
            )
            .count(),
          0
        );
        const notice = view.locator('[data-cv-technology-malformed]');
        assert.equal(await notice.isVisible(), true);
        assert.deepEqual(
          await rawInventory
            .locator('[data-cv-technology-malformed-terms] li')
            .allTextContents(),
          ['JavaScript/ → JavaScript', 'JavaScript/ → JavaScript']
        );
        const { review } = await store.get('jobs-cv-technology-review:jobs');
        assert.equal(review.report.complete, legacy);
        assert.deepEqual(review.report.changes, []);
        await page.reload();
        await notice.waitFor();
        console.log(
          JSON.stringify({
            complete: false,
            malformedTerms: 2,
            nativeChanges: 0,
            legacyReceiptRetained: legacy,
            reload: true,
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

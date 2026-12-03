import assert from 'node:assert/strict';
import { vacancyBrowserFixture } from '../../../experiments/issue-56/vacancy-browser-fixture.mjs';
import { requirementFixture } from '../../../experiments/issue-56/vacancy-requirements-fixture.mjs';
import { assertViewportFits } from './e2e-viewport.mjs';

export const verifyVacancyRequirements = async (
  browser,
  { screenshot, before = false } = {}
) => {
  const data = await requirementFixture();
  try {
    const fixture = await vacancyBrowserFixture(browser, {
      exports: { service: () => ({ artifactRoot: data.artifactRoot }) },
    });
    const { page, store, records } = fixture;
    try {
      for (const row of data.rows) {
        await store.put(row);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`${fixture.base}/#/cv`);
      const view = page.locator('[data-vacancy-technologies]');
      await view
        .locator('[data-technology-field="resume"]')
        .selectOption(`${data.receipt.exportId}:${data.receipt.hash}`);
      await view.locator('[data-technology-action="analyze"]').click();
      const statistics = view.locator('[data-technology-statistics]');
      await statistics.locator(':scope > summary').click();
      const summary = page.locator('[data-vacancy-requirement-summary]');
      assert.equal(await summary.count(), before ? 0 : 1);
      if (!before) {
        await summary.locator('summary').click();
        assert.match(await summary.textContent(), /Confirmed applications: 1/u);
        assert.match(await summary.textContent(), /Code review \(2\)/u);
        assert.match(await summary.textContent(), /Distributed systems \(1\)/u);
        assert.doesNotMatch(await summary.textContent(), /English \(\d\)/u);
      }
      const evidence = before ? statistics : summary;
      await evidence.evaluate((node) =>
        node.scrollIntoView({ block: 'center', behavior: 'instant' })
      );
      await assertViewportFits(page);
      if (screenshot) {
        await page.screenshot({ path: screenshot });
      }
      assert.equal(records.length, 0);
      assert.deepEqual(fixture.errors, []);
      return { summary: !before, providerReads: records.length };
    } finally {
      await fixture.close();
    }
  } finally {
    await data.close();
  }
};

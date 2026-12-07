import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { vacancyBrowserFixture } from '../../../experiments/issue-56/vacancy-browser-fixture.mjs';
import { technologyFixture } from '../../../experiments/issue-56/technology-fixture.mjs';

export const verifyTechnologySummary = async (
  browser,
  { screenshots } = {}
) => {
  const data = await technologyFixture();
  const fixture = await vacancyBrowserFixture(browser, {
    exports: { service: () => ({ artifactRoot: data.artifactRoot }) },
  });
  const { page, records, store } = fixture;
  const view = page.locator('[data-vacancy-technologies]');
  const stats = view.locator('[data-technology-statistics]');
  const review = stats.locator('[data-technology-review-summary]');
  const openStats = () => stats.locator(':scope > summary').click();
  const snapshot = async (target, name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await target.evaluate((node) =>
        node.scrollIntoView({ block: 'center', behavior: 'instant' })
      );
      await page.screenshot({ path: join(screenshots, `${name}.png`) });
    }
  };
  try {
    await page.setViewportSize({ width: 1180, height: 950 });
    for (const row of data.rows) {
      await store.put(row);
    }
    await page.goto(`${fixture.base}/#/cv`);
    await view
      .locator('[data-technology-field="resume"]')
      .selectOption(`${data.receipt.exportId}:${data.receipt.hash}`);
    await view.locator('[data-technology-action="analyze"]').click();
    await stats.waitFor();
    await openStats();
    if (!(await review.count())) {
      await snapshot(stats, 'before');
      assert.fail('Corpus statistics have no combined technology review');
    }
    await review.locator(':scope > summary').click();
    await review
      .locator('[data-technology-review="aliasSuggestions"] > summary')
      .click();
    await review
      .locator('[data-technology-review="ambiguous"] > summary')
      .click();
    assert.match(await review.innerText(), /Postgres → PostgreSQL \(2\)/u);
    assert.match(
      await review.innerText(),
      /NPM → Nginx Proxy Manager \/ npm \(1\)/u
    );
    assert.equal(await records.length, 0);
    await snapshot(review, 'after');
    const saved = (await store.get('jobs-technology-analysis:jobs')).analysis;
    await page.reload();
    await view
      .locator(`[data-technology-report="${saved.fingerprint}"]`)
      .waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await openStats();
    await review.locator(':scope > summary').click();
    await review
      .locator('[data-technology-review="aliasSuggestions"] > summary')
      .click();
    assert.match(await review.innerText(), /Postgres → PostgreSQL \(2\)/u);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    );
    await snapshot(review, 'phone');
    assert.deepEqual(fixture.errors, []);
    return { cachedVacancies: 2, providerReads: records.length };
  } finally {
    await fixture.close();
    await data.close();
  }
};

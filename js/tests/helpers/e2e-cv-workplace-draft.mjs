import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvWorkplacePrepareBrowserFixture } from '../../../experiments/issue-56/cv-workplace-prepare-browser-fixture.mjs';
import { clickCvPreparation } from './e2e-cv-prepare-recovery.mjs';

export const verifyCvWorkplaceDraftProtection = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser);
  const { page, provider } = f;
  const panel = page.locator('[data-cv-preparation]');
  const button = panel.locator(
    '[data-cv-prepare-change="en:jobs.0.description"]'
  );
  try {
    await page.goto(`${f.base}/#/cv`);
    await panel
      .locator('[data-cv-prepare-record="en:jobs.0.description"]')
      .fill('123');
    await f.open({ screen: 'overview', list: { contactDraft: true } });
    const contact = provider.getByLabel('Phone');
    await contact.fill('Owner changed this number');
    const startingUrl = provider.url();
    const startingNavigations = f.counters.navigations;
    await clickCvPreparation(page, button, before ? 'prepared' : 'failed');
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await provider.screenshot({
        path: join(screenshots, before ? 'before.png' : 'after.png'),
      });
    }
    assert.equal(provider.url(), startingUrl);
    assert.equal(f.counters.navigations, startingNavigations);
    assert.equal(await contact.inputValue(), 'Owner changed this number');
    assert.match(await panel.textContent(), /jobs-cv-draft/u);
    assert.equal(f.counters.reads, 0);
    assert.equal(f.counters.saves, 0);
    assert.equal(f.counters.attached, f.counters.detached);
  } finally {
    await f.close();
  }
};

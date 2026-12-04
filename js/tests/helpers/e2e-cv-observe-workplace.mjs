import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvWorkplacePrepareBrowserFixture } from '../../../experiments/issue-56/cv-workplace-prepare-browser-fixture.mjs';
import { routePublishedWebBundle } from '../../../experiments/issue-56/published-web-bundle.mjs';

export const verifyCvObserveWorkplace = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    followupMode: true,
    singleTarget: true,
  });
  const { page, provider, counters } = f;
  const change = 'en:jobs.0.description';
  const field = provider.locator('textarea');
  const text = 'Owner workshop responsibilities, already reviewed.';
  const panel = page.locator('[data-cv-preparation]');
  const state = (value) =>
    panel.locator(`[data-cv-preparation-state="${value}"]`);
  const record = panel.locator(`[data-cv-prepare-record="${change}"]`);
  const observe = panel.locator(`[data-cv-observe-existing="${change}"]`);
  const prepare = panel.locator(`[data-cv-prepare-change="${change}"]`);
  const openDraft = async (options) => {
    await f.open(options);
    await provider.waitForFunction(() => globalThis.fixtureHydrated);
    await field.fill(text);
  };
  const shot = async (name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await panel.screenshot({
        path: join(screenshots, `${name}.png`),
        style: '.topbar, .bottom-nav { visibility: hidden }',
      });
    }
  };
  try {
    if (before) {
      await routePublishedWebBundle(page, 'acc39716', [
        'js/src/web/cv-prepare-panel.js',
      ]);
    }
    await page.setViewportSize({ width: 430, height: 900 });
    await page.goto(`${f.base}/#/cv`);
    await record.fill('123');
    await panel.locator('[data-cv-prepare-observe-save]').check();
    if (before) {
      await openDraft();
      await prepare.click();
      await state('failed').getByText('jobs-cv-baseline').waitFor();
      assert.equal(await observe.count(), 0);
      assert.equal(await field.inputValue(), text);
      await shot('workplace-before');
      return;
    }
    await openDraft({ saved: { company: 'Different saved record' } });
    await observe.click();
    await state('failed').getByText('jobs-cv-baseline').waitFor();
    assert.equal(await field.inputValue(), text);
    const savedReads = counters.reads;
    await record.fill('456');
    await observe.click();
    await state('failed').getByText('jobs-cv-page').waitFor();
    assert.equal(counters.reads, savedReads);
    assert.equal(counters.saves, 0);
    await record.fill('123');
    await openDraft();
    const { navigations } = counters;
    const inputs = await provider.evaluate(() => globalThis.fixtureInputs);
    await observe.click();
    await state('awaiting-save')
      .getByText('Watching for Save in the open HeadHunter draft.')
      .waitFor();
    assert.equal(counters.saves, 0);
    assert.equal(counters.navigations, navigations);
    assert.equal(await field.inputValue(), text);
    assert.equal(
      await field.evaluate((node) => node === document.activeElement),
      true
    );
    assert.equal(
      await provider.evaluate(() => globalThis.fixtureInputs),
      inputs
    );
    await shot('workplace-awaiting');
    await provider.locator('[data-qa="profile-layout-save-button"]').click();
    await state('saved')
      .getByText('The export contains your final edits.')
      .waitFor();
    await page.reload();
    await state('saved').waitFor();
    await shot('workplace-confirmed');
    assert.equal(counters.saves, 1);
    assert.deepEqual(counters.destinations.slice(navigations), [
      `https://hh.ru/resume/${f.change.hash}`,
    ]);
    assert.equal(counters.attached, counters.detached);
    const snapshots = await f.runtimeStore.get('jobs-cv-snapshots:jobs');
    assert.equal(
      snapshots.snapshots.find(({ hash }) => hash === f.change.hash).cv.jobs[0]
        .description,
      text
    );
    assert.deepEqual(f.errors, []);
    return {
      saves: counters.saves,
      extraNavigations: counters.navigations - navigations - 1,
    };
  } finally {
    await f.close();
  }
};

import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  cvCreatedWorkplaceBrowserFixture,
  openFixtureWorkplace,
} from '../../experiments/issue-56/cv-created-workplace-browser-fixture.mjs';

const runHydratedWorkplaceSave = async (
  browser,
  { before = false, synthetic = false, ambiguous = false } = {}
) => {
  const fixture = await cvCreatedWorkplaceBrowserFixture(browser, {
    hydrated: true,
  });
  const { page, provider, listUrl, store, counters, createdCounters } = fixture;
  const ready = !before && !synthetic;
  const verified = ready && !ambiguous;
  const panel = page.locator('[data-cv-save-watch]');
  const state = (name) => panel.locator(`[data-cv-watch-state="${name}"]`);
  const action = (name) => panel.locator(`[data-cv-watch-action="${name}"]`);
  const openWorkplace = openFixtureWorkplace(provider);
  let newDocument = 0;
  provider.on('domcontentloaded', () => newDocument++);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${fixture.base}/#/cv`);
    await action('start').click();
    await state('watching').waitFor();
    if (ambiguous) {
      fixture.mode('ambiguous');
    }
    assert.equal(await openWorkplace({ synthetic }), ready);
    assert.equal(createdCounters.exports, ready ? 2 : 0);
    await provider
      .locator('textarea')
      .fill('Workplace created in the hydrated list');
    await provider.locator('[data-qa="profile-layout-save-button"]').click();
    await state(verified ? 'saved' : 'not-saved').waitFor();
    assert.equal(provider.url(), listUrl);
    const saved = await store.get('jobs-cv-snapshots:jobs');
    if (!verified) {
      assert.equal(saved, null);
      assert.equal(createdCounters.lists, ready ? 0 : 1);
      assert.equal(createdCounters.records, 0);
    } else {
      assert.equal(saved.snapshots[0].workplace.recordId, '987');
      assert.equal(saved.snapshots[1].workplace.checked, false);
      assert.equal(createdCounters.lists, 0);
      assert.equal(createdCounters.records, 1);
    }
    const directory = process.env.CV_HYDRATED_SCREENSHOTS;
    if (directory && (before || verified)) {
      await mkdir(directory, { recursive: true });
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(directory, before ? 'before.png' : 'after.png'),
      });
    }
    await action('stop').click();
    await state('stopped').waitFor();
    assert.equal(counters.attachments, 1);
    assert.equal(counters.detached, 1);
    assert.equal(createdCounters.ownerSaves, 1);
    assert.equal(newDocument, 0);
    assert.deepEqual(fixture.errors, []);
    return {
      ownerSaves: 1,
      verifiedSaves: Number(verified),
      synthetic,
      ambiguous,
      newDocument,
    };
  } finally {
    await fixture.close();
  }
};

const before = process.env.CV_HYDRATED_BEFORE === '1';
const verifyCvHydratedWorkplace = (browser) =>
  runHydratedWorkplaceSave(browser, { before });
const refuseSyntheticAdd = (browser) =>
  runHydratedWorkplaceSave(browser, { synthetic: true });
const refuseAmbiguousIds = (browser) =>
  runHydratedWorkplaceSave(browser, { ambiguous: true });
await runBrowserScenarios(
  'cv-created-workplace-hydrated',
  before
    ? [verifyCvHydratedWorkplace]
    : [verifyCvHydratedWorkplace, refuseSyntheticAdd, refuseAmbiguousIds]
);

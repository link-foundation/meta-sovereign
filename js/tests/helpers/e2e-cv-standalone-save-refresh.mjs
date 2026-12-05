import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvPrepareBrowserFixture } from '../../../experiments/issue-56/cv-prepare-browser-fixture.mjs';
import { waitForCvSaveObservation } from './e2e-cv-prepare-recovery.mjs';

export const verifyAutomaticStandaloneAlias = async (
  browser,
  { stop = false, screenshot, recoverOwnerAlias = false, before = false } = {}
) => {
  const f = await cvPrepareBrowserFixture(browser, {
    refreshPair: true,
    managedEditor: true,
    automaticAliases: true,
    recoverOwnerAlias,
  });
  const { page, provider } = f;
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${f.base}/#/cv`);
    const review = page.locator('[data-cv-technology-review]');
    const preparation = review.locator('[data-cv-preparation]');
    const awaiting = preparation.locator(
      '[data-cv-preparation-state="awaiting-save"]'
    );
    if (screenshot) {
      const state = before
        ? preparation.locator('[data-cv-preparation-state="interrupted"]')
        : awaiting;
      await state.scrollIntoViewIfNeeded({ timeout: 10000 });
      await page.screenshot({ path: screenshot });
    }
    await awaiting.waitFor(recoverOwnerAlias ? { timeout: 10000 } : {});
    assert.equal(f.pairReads.length, 0);
    assert.equal(await provider.evaluate(() => globalThis.fixtureSaves), 0);
    if (stop) {
      await preparation.locator('[data-cv-prepare-cancel]').click();
      await preparation
        .locator('[data-cv-preparation-state="observation-stopped"]')
        .waitFor();
      await page.reload();
      await preparation
        .locator('[data-cv-preparation-state="observation-stopped"]')
        .waitFor();
      assert.equal(await provider.evaluate(() => globalThis.fixtureSaves), 0);
      assert.equal(f.pairReads.length, 0);
      assert.deepEqual(f.errors, []);
      return { stopped: true, saves: 0, pairedExports: 0 };
    }
    const ownerAbout = `${f.change.after}\nOwner reviewed this biography.`;
    if (recoverOwnerAlias) {
      const { requestId } = await f.runtimeStore.get(
        'jobs-cv-prepare-latest:jobs'
      );
      const observation = await f.runtimeStore.get(
        `jobs-cv-prepare:${requestId}`
      );
      assert.notEqual(requestId, f.data.input.requestId);
      assert.equal(observation.refreshExportId, f.originalExportId);
      assert.equal(observation.observeExisting, true);
      assert.deepEqual(f.editorConnections, { opened: 0, connected: 1 });
      assert.equal(f.counters.navigations, 1);
      assert.equal(await provider.locator('textarea').inputValue(), ownerAbout);
    } else {
      await provider.locator('textarea').fill(ownerAbout);
    }
    await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    await review
      .locator('[data-cv-technology-action="refresh-receipt"]')
      .click();
    await review
      .locator('[data-cv-technology-refresh-result="rebuilt"]')
      .waitFor();
    const { review: next } = await f.runtimeStore.get(
      'jobs-cv-technology-review:jobs'
    );
    assert.equal(next.status, 'draft');
    assert.deepEqual(next.selected, []);
    assert.equal(
      next.sources.find(({ cv }) => cv.language === 'en').cv.about,
      ownerAbout
    );
    assert.equal(f.pairReads.length, 1);
    assert.equal(f.counters.attached, f.counters.detached);
    assert.equal(await provider.evaluate(() => globalThis.fixtureSaves), 1);
    assert.deepEqual(f.errors, []);
    return { saves: 1, pairedExports: 1, selected: next.selected.length };
  } finally {
    await f.close();
  }
};

export const verifyAutomaticStandaloneAliasStop = (browser) =>
  verifyAutomaticStandaloneAlias(browser, { stop: true });

export const verifyOwnerAliasObserverRecovery = (browser) =>
  verifyAutomaticStandaloneAlias(browser, { recoverOwnerAlias: true });

export const verifyStandaloneCvSaveRefresh = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvPrepareBrowserFixture(browser, {
    refreshPair: true,
    managedEditor: true,
  });
  const { page, provider } = f;
  const review = page.locator('[data-cv-technology-review]');
  const panel = review.locator('[data-cv-preparation]');
  const prepare = panel.locator('[data-cv-prepare-change="en:about"]');
  const arm = panel.locator('[data-cv-prepare-refresh-after-save]');
  const receipt = review.locator(
    '[data-cv-technology-action="refresh-receipt"]'
  );
  const state = (value) =>
    panel.locator(`[data-cv-preparation-state="${value}"]`);
  const observeSave = () =>
    waitForCvSaveObservation({
      page,
      button: prepare,
      receipt: state('awaiting-save'),
      counters: f.counters,
    });
  const shot = async (target, name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await target.evaluate((node) =>
        node.scrollIntoView({ block: 'center', behavior: 'instant' })
      );
      await page.screenshot({ path: join(screenshots, `${name}.png`) });
    }
  };
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${f.base}/#/cv`);
    const dedicated = panel.locator('[data-cv-prepare-open-editor]');
    await dedicated.check();
    if (before) {
      await shot(dedicated, 'earlier-standalone-preparation');
      assert.equal(await arm.count(), 1, 'Expected paired refresh before Save');
      return;
    }
    await arm.check();
    await shot(arm, 'refresh-armed-before-save');
    await observeSave();
    assert.equal(f.pairReads.length, 0);
    await provider.locator('[data-qa="resume-partial-edit-cancel"]').click();
    await state('owner-cancelled').waitFor();
    assert.equal(f.pairReads.length, 0);
    await f.open();
    await observeSave();
    const vacancies = page.locator('[data-vacancies]');
    await vacancies.locator('[data-vacancy-field="query"]').fill('Python');
    await vacancies.locator('[data-vacancy-action="search"]').click();
    await vacancies
      .locator('[data-vacancy-card="https://hh.ru/vacancy/123"]')
      .waitFor();
    await state('awaiting-save').waitFor();
    assert.equal(f.records.length, 1);
    assert.equal(f.records[0].closed, true);
    const ownerAbout = `${f.change.after}\nOwner reviewed this biography.`;
    await provider.locator('textarea').fill(ownerAbout);
    assert.equal(f.pairReads.length, 0);
    await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    await state('saved').waitFor();
    await receipt.waitFor();
    await page.reload();
    await receipt.click();
    const rebuilt = review.locator(
      '[data-cv-technology-refresh-result="rebuilt"]'
    );
    await rebuilt.waitFor();
    const { review: next } = await f.runtimeStore.get(
      'jobs-cv-technology-review:jobs'
    );
    assert.equal(next.status, 'draft');
    assert.deepEqual(next.selected, []);
    assert.equal(next.replannedFrom, f.data.review.fingerprint);
    assert.equal(
      next.sources.find(({ cv }) => cv.language === 'en').cv.about,
      ownerAbout
    );
    assert.equal(f.pairReads.length, 1);
    assert.equal(f.counters.attached, f.counters.detached);
    assert.equal(await provider.evaluate(() => globalThis.fixtureSaves), 1);
    assert.deepEqual(f.errors, []);
    await shot(rebuilt, 'fresh-draft-after-owner-save');
    return {
      searches: f.records.length,
      saves: 1,
      pairedExports: 1,
      selected: next.selected.length,
    };
  } finally {
    await f.close();
  }
};

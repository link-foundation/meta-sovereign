import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvPrepareBrowserFixture } from '../../../experiments/issue-56/cv-prepare-browser-fixture.mjs';
import { waitForCvSaveObservation } from './e2e-cv-prepare-recovery.mjs';

const verifyNewReview = async ({
  f,
  edited,
  reviewScreenshots,
  freshnessBefore,
  replan,
}) => {
  const { page } = f;
  const section = page.locator('[data-cv-technology-review]');
  const notice = section.locator('[data-cv-technology-refresh-required]');
  const prepare = section.locator('[data-cv-prepare-change="en:about"]');
  const refresh = section.locator('[data-cv-technology-action="refresh"]');
  const rebuild = section.locator(
    '[data-cv-technology-action="refresh-rebuild"]'
  );
  const build = section.locator('[data-cv-technology-action="generate"]');
  const shot = async (name) => {
    if (reviewScreenshots) {
      await mkdir(reviewScreenshots, { recursive: true });
      await section.evaluate((node) => {
        node.style.scrollMarginTop = '60px';
        node.scrollIntoView({ block: 'start' });
      });
      await page.screenshot({ path: join(reviewScreenshots, `${name}.png`) });
    }
  };
  await prepare.waitFor();
  if (freshnessBefore) {
    assert.equal(await notice.count(), 0);
    await shot('before');
    return;
  }
  await notice.waitFor();
  assert.equal(await prepare.isDisabled(), true);
  assert.equal(await build.isDisabled(), true);
  await shot('refresh-required');
  await (replan ? rebuild : refresh).click();
  await page.waitForFunction(() =>
    globalThis.document.querySelector('[data-resume-export-state="completed"]')
  );
  if (!replan) {
    await shot('exports-ready');
    await build.click();
  }
  await notice.waitFor({ state: 'detached' });
  const row = await f.runtimeStore.get('jobs-cv-technology-review:jobs');
  assert.equal(row.review.status, 'draft');
  assert.deepEqual(row.review.report.blockers, []);
  assert.notEqual(row.review.fingerprint, f.data.review.fingerprint);
  assert.equal(
    row.review.sources.find(({ cv }) => cv.language === 'en').cv.about,
    edited
  );
  assert.equal(f.pairReads.length, 1);
  if (replan) {
    await page.reload();
    await section
      .locator('[data-cv-technology-refresh-result="rebuilt"]')
      .waitFor();
    assert.equal(await notice.count(), 0);
    await shot('review-rebuilt');
  }
};

export const verifyCvPreparationObservation = async (
  browser,
  {
    before = false,
    screenshots,
    reviewScreenshots,
    freshnessBefore = false,
    managedEditor = !before,
    replan = managedEditor,
  } = {}
) => {
  const f = await cvPrepareBrowserFixture(browser, {
    refreshPair: true,
    managedEditor,
  });
  const { page, provider } = f;
  const panel = page.locator('[data-cv-preparation]');
  const state = (value) =>
    panel.locator(`[data-cv-preparation-state="${value}"]`);
  const prepare = panel.locator('[data-cv-prepare-change="en:about"]');
  const observeSave = () =>
    waitForCvSaveObservation({
      page,
      button: prepare,
      receipt: state('awaiting-save'),
      counters: f.counters,
      timeout: 8000,
    });
  const dedicated = panel.locator('[data-cv-prepare-open-editor]');
  const observation = panel.locator('[data-cv-prepare-observe-save]');
  const count = () => provider.evaluate(() => globalThis.fixtureSaves);
  const shot = async (name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await panel.screenshot({ path: join(screenshots, `${name}.png`) });
    }
  };
  try {
    await page.setViewportSize({ width: 430, height: 900 });
    await page.goto(`${f.base}/#/cv`);
    if (before) {
      await observation.waitFor();
      assert.equal(await dedicated.count(), 0);
      await shot('review-before');
      await prepare.click();
      await state('prepared').waitFor();
      await shot('before');
      return;
    }
    if (managedEditor) {
      await dedicated.check();
      assert.equal(await observation.isChecked(), true);
      assert.equal(await observation.isDisabled(), true);
      await shot('review');
    } else {
      await observation.check();
    }
    await observeSave();
    if (managedEditor) {
      await state('awaiting-save')
        .getByText(/cv-aliases/u)
        .waitFor();
      assert.equal(f.counters.navigations, 1);
    }
    await provider.locator('[data-qa="resume-partial-edit-cancel"]').click();
    await state('owner-cancelled').waitFor({ timeout: 8000 });
    assert.equal(await count(), 0);
    await f.open();

    await observeSave();
    assert.equal(
      await provider.locator('textarea').inputValue(),
      f.change.after
    );
    assert.equal(await count(), 0);
    assert.equal(f.exportReads(), 0);
    await shot('awaiting');

    const edited = `${f.change.after}\nOwner reviewed this biography.`;
    await provider.locator('textarea').fill(edited);
    await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    await state('saved').waitFor({ timeout: 8000 });
    const verified = state('saved').locator('[data-cv-prepare-verified]');
    assert.equal(
      await verified.textContent(),
      'The export contains your final edits.'
    );
    assert.equal(await count(), 1);
    assert.ok(f.exportReads() > 0);
    const snapshots = await f.runtimeStore.get('jobs-cv-snapshots:jobs');
    assert.equal(
      snapshots.snapshots.find((row) => row.hash === f.change.hash).cv.about,
      edited
    );
    await page.reload();
    await state('saved').waitFor({ timeout: 5000 });
    await shot('after');

    const attachments = f.counters.attached;
    await verifyNewReview({
      f,
      edited,
      reviewScreenshots,
      freshnessBefore,
      replan,
    });
    assert.equal(f.counters.attached, attachments);
    assert.equal(await count(), 1);
    assert.equal(f.counters.attached, f.counters.detached);
    assert.deepEqual(f.errors, []);
    return {
      trustedSaves: 1,
      savedExportReads: f.exportReads(),
      resourcesDrained: true,
    };
  } finally {
    await f.close();
  }
};

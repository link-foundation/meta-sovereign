import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from './published-web-bundle.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { nativeApplicationForm } from '../../js/tests/helpers/application-native-request.mjs';

const captureViewport = async (target, page, capture, name) => {
  await target.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await capture(name, page);
};

const startBatchReview = async ({ batch, panel, page }) => {
  const { field, button, phase } = batch();
  await panel.locator('[data-application-option="supervised"]').check();
  await field('urls').fill('https://hh.ru/vacancy/123');
  await field('confirmBatch').check();
  await button('start').click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-application-batch-action="follow"]')
        ?.disabled === false
  );
  await button('follow').click();
  await field('batchPaused').click();
  await phase('paused');
};

const applicationActions = (page) =>
  page.evaluate(() => [
    globalThis.applicationEntries,
    globalThis.applicationAttempts,
  ]);

const approveDraft = async (fixture, review, capture, approveBefore) => {
  const { page } = fixture;
  const select = review.locator('[data-cv-technology-select="ru:about"]');
  const save = review.locator('[data-cv-technology-action="save"]');
  await select.waitFor();
  assert.equal(await select.isChecked(), false);
  if (approveBefore) {
    assert(await select.isDisabled());
    assert(await save.isDisabled());
    await captureViewport(save, page, capture, 'before');
    return false;
  }
  await select.check();
  await captureViewport(save, page, capture, 'ready');
  await save.click();
  const saved = review.getByText('Selected changes saved as a local review.', {
    exact: false,
  });
  await saved.waitFor();
  await page.reload();
  await saved.waitFor();
  assert(await select.isChecked());
  const { review: approved } = await fixture.store.get(
    'jobs-cv-technology-review:jobs'
  );
  assert.equal(approved.status, 'reviewed');
  assert.deepEqual(approved.selected, ['ru:about']);
  await captureViewport(saved, page, capture, 'approved');
  return true;
};

const rebuildDraft = async (
  fixture,
  review,
  capture,
  { approve, rebuildBefore, refreshAfterSave }
) => {
  const { page } = fixture;
  const replan = review.locator(
    `[data-cv-technology-action="${refreshAfterSave ? 'refresh-receipt' : 'refresh-rebuild'}"]`
  );
  await replan.waitFor();
  if (rebuildBefore) {
    assert(await replan.isDisabled());
    await captureViewport(replan, page, capture, 'before');
    return false;
  }
  assert(await replan.isEnabled());
  if (!approve || refreshAfterSave) {
    await captureViewport(replan, page, capture, 'ready');
  }
  await replan.click();
  const rebuilt = review.locator(
    '[data-cv-technology-refresh-result="rebuilt"]'
  );
  await rebuilt.waitFor();
  await page.reload();
  await rebuilt.waitFor();
  assert.equal(fixture.pairReads.length, 2);
  assert.equal(new Set(fixture.pairReads).size, 2);
  if (!approve || refreshAfterSave) {
    await captureViewport(rebuilt, page, capture, 'rebuilt');
  }
  return true;
};

const verifyEditor = async (browser, flags, captureEvidence = false) => {
  const before = flags.includes('--before');
  const rebuildBefore = flags.includes('--rebuild-before');
  const approveBefore = flags.includes('--approve-before');
  const batchBefore = flags.includes('--batch-before');
  const batchMode = batchBefore || flags.includes('--batch');
  const refreshAfterSave = flags.includes('--refresh-after-save');
  const approve =
    refreshAfterSave ||
    batchMode ||
    approveBefore ||
    flags.includes('--approve');
  const rebuild = approve || rebuildBefore || flags.includes('--rebuild');
  const fixture = await applicationResumeComparisonFixture(browser, {
    aliasDraft: true,
    managedEditor: true,
    bilingual: true,
    rebuildPair: rebuild,
  });
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const editor = page.locator('[data-cv-preparation]');
  const prepare = editor.locator('[data-cv-prepare-change="en:about"]');
  const review = page.locator('[data-cv-technology-review]');
  const screenshotDirectory = refreshAfterSave
    ? 'issue-56-application-refresh-after-save'
    : batchMode
      ? 'issue-56-batch-cv-review'
      : approve
        ? 'issue-56-application-review-approval'
        : rebuild
          ? 'issue-56-application-paired-rebuild'
          : 'issue-56-application-bilingual-editor';
  const capture = controls.screenshot(
    captureEvidence ? `docs/screenshots/${screenshotDirectory}` : null,
    refreshAfterSave
      ? 'refresh'
      : batchMode
        ? 'batch'
        : approve
          ? 'approval'
          : rebuild
            ? 'paired'
            : 'bilingual'
  );
  const shot = async (name) => {
    await editor.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await capture(name, editor);
  };
  try {
    if (before || rebuildBefore || approveBefore || batchBefore) {
      await routePublishedWebBundle(
        page,
        batchBefore
          ? '0a530ded'
          : approveBefore
            ? 'c548c039'
            : rebuildBefore
              ? 'f168e456'
              : '047c8dfa',
        [
          'js/src/web/cv-technology-review.js',
          'js/src/web/cv-prepare-panel.js',
          'js/src/web/cv-technology-state.js',
          'js/src/web/cv-technology-view.js',
        ]
      );
    }
    await controls.select();
    await panel
      .locator('[data-application-option="applicationSearchUrl"]')
      .fill(fixture.searchUrl);
    if (batchMode) {
      await startBatchReview(controls);
    } else {
      await action('start').click();
      await panel.locator('[data-application-state="ready"]').waitFor();
    }
    const owned =
      nativeApplicationForm(browser, 'https://hh.ru/vacancy/123') ??
      nativeApplicationForm(browser);
    const initialActions = await applicationActions(owned);
    assert.equal(initialActions[1], 0);
    if (!batchMode) {
      assert.deepEqual(initialActions, [0, 0]);
    }
    await controls.phone();
    if (before || batchBefore) {
      await prepare.waitFor();
      assert(await prepare.isDisabled());
      await shot('before');
      return;
    }
    await editor.locator('[data-cv-prepare-application]').waitFor();
    if (!rebuild || batchMode) {
      await shot('ready');
    }
    if (refreshAfterSave) {
      const optIn = editor.locator('[data-cv-prepare-refresh-after-save]');
      assert.equal(await optIn.isChecked(), false);
      await optIn.check();
      await shot('armed');
    }
    await prepare.click();
    await editor
      .locator('[data-cv-preparation-state="awaiting-save"]')
      .waitFor();
    const { native } = fixture;
    assert.equal(native.exportReads(), 0);
    assert.equal(fixture.pairReads.length, 0);
    assert.equal(
      await native.provider.evaluate(() => globalThis.fixtureSaves),
      0
    );
    if (!rebuild || batchMode) {
      await shot('awaiting');
    }
    const text = native.provider.locator('textarea');
    assert.match(await text.inputValue(), /PostgreSQL \(Postgres\)/u);
    const edited = `${await text.inputValue()}\nThe owner revised this text.`;
    await text.fill(edited);
    await native.provider
      .locator('[data-qa="resume-partial-edit-save"]')
      .click();
    await editor.locator('[data-cv-preparation-state="saved"]').waitFor();
    await page.reload();
    await editor.locator('[data-cv-preparation-state="saved"]').waitFor();
    assert.equal(owned.isClosed(), false);
    assert(await action('close').isEnabled());
    assert.deepEqual(await applicationActions(owned), initialActions);
    assert.equal(native.exportReads(), 1);
    const snapshots = await fixture.store.get('jobs-cv-snapshots:jobs');
    assert.equal(snapshots.snapshots[0].cv.about, edited);
    let approved = false;
    if (rebuild) {
      const rebuilt = await rebuildDraft(fixture, review, capture, {
        approve,
        rebuildBefore,
        refreshAfterSave,
      });
      if (rebuilt && approve) {
        approved = await approveDraft(fixture, review, capture, approveBefore);
      }
      assert.equal(owned.isClosed(), false);
      assert(await action('close').isEnabled());
      assert.deepEqual(await applicationActions(owned), initialActions);
    } else {
      await shot('saved');
    }
    if (batchMode) {
      const { button, phase } = controls.batch();
      await phase('paused');
      await button('stop').click();
      await phase('stopped');
    }
    await controls.close(owned);
    return {
      ownerSaves: 1,
      freshExports: 1,
      pairedExports: fixture.pairReads.length,
      approved,
      applicationActions: 0,
    };
  } finally {
    await fixture.close();
  }
};

export const verifyApplicationBilingualSaveRefresh = (browser) =>
  verifyEditor(browser, ['--refresh-after-save']);

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await runBrowserScenarios('application-bilingual-editor', [
    (browser) => verifyEditor(browser, process.argv.slice(2), true),
  ]);
}

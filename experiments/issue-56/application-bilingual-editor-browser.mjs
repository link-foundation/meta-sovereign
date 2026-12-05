import { pathToFileURL } from 'node:url';
import { vacancyCacheRows } from '../../js/src/assignments/vacancy-archive.js';
import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from './published-web-bundle.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { nativeApplicationForm } from '../../js/tests/helpers/application-native-request.mjs';
import { waitForCvSaveObservation } from '../../js/tests/helpers/e2e-cv-prepare-recovery.mjs';
import { decodeWire } from '../../js/src/transport/lino.js';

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

const holdFirstEvidenceRead = async (page) => {
  const path = /\/technology-review-evidence\?/u;
  const captured = Promise.withResolvers();
  const release = Promise.withResolvers();
  await page.route(
    path,
    async (route) => {
      try {
        const response = await route.fetch();
        captured.resolve(response);
        await release.promise;
        await route.fulfill({ response });
      } catch (error) {
        captured.reject(error);
        throw error;
      }
    },
    { times: 1 }
  );
  void captured.promise.catch(() => {});
  return {
    wait: async () => {
      let timer;
      const deadline = new Promise((_, reject) => {
        timer = setTimeout(
          () =>
            reject(new Error('The paired review did not read its evidence.')),
          10_000
        );
      });
      try {
        const response = await Promise.race([captured.promise, deadline]);
        assert.equal(response.status(), 200);
        assert.equal(
          decodeWire(await response.body(), response.headers()['content-type'])
            .state,
          'current'
        );
      } finally {
        clearTimeout(timer);
      }
    },
    release: release.resolve,
  };
};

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
  { approve, rebuildBefore, refreshAfterSave, beforeReload }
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
  await beforeReload?.();
  await page.reload();
  await rebuilt.waitFor();
  assert.equal(fixture.pairReads.length, 2);
  assert.equal(new Set(fixture.pairReads).size, 2);
  if (!approve || refreshAfterSave) {
    await captureViewport(rebuilt, page, capture, 'rebuilt');
  }
  return true;
};

const replanWithNewVacancy = async (
  fixture,
  review,
  capture,
  before,
  evidenceBefore,
  heldRead
) => {
  const { page, store } = fixture;
  const storedReview = () => store.get('jobs-cv-technology-review:jobs');
  const { review: stale } = await storedReview();
  const select = review.locator('[data-cv-technology-select="ru:about"]');
  await select.check();
  const save = review.locator('[data-cv-technology-action="save"]');
  const evidence = review.locator(
    '[data-cv-technology-evidence-notice="stale"]'
  );
  const recheck = async () => {
    await page.bringToFront();
    await page.evaluate(() => {
      globalThis.document.dispatchEvent(
        new globalThis.Event('visibilitychange')
      );
    });
  };
  const vacancy = (await vacancyCacheRows(store)).find(({ url }) =>
    url.endsWith('/124')
  );
  assert(vacancy);
  const updateEvidence = () =>
    store.put({ ...vacancy, skills: [...vacancy.skills, 'Git'] });
  if (before || evidenceBefore) {
    await updateEvidence();
    await recheck();
    const receipt = page.waitForResponse(
      (response) =>
        response.url().endsWith('/technology-review-save') &&
        response.request().method() === 'POST'
    );
    assert(await save.isEnabled());
    if (evidenceBefore) {
      await captureViewport(save, page, capture, 'before');
    }
    await save.click();
    assert.equal((await receipt).status(), before ? 200 : 409);
  } else {
    await recheck();
    await heldRead.wait();
    await updateEvidence();
    await recheck();
    heldRead.release();
    await evidence.waitFor().catch(async (error) => {
      await captureViewport(save, page, capture, 'before');
      throw error;
    });
    assert(await save.isDisabled());
    assert(await select.isChecked());
    assert.equal(
      await review
        .locator('[data-cv-technology-refresh-result="rebuilt"]')
        .count(),
      0
    );
  }
  if (before) {
    const approved = review.getByText(
      'Selected changes saved as a local review.',
      { exact: false }
    );
    await approved.waitFor();
    const { review: accepted } = await storedReview();
    assert.equal(accepted.previousFingerprint, stale.fingerprint);
    assert(!accepted.observed.some(({ spelling }) => spelling === 'Git'));
    await captureViewport(approved, page, capture, 'before');
    return false;
  }
  assert.equal((await storedReview()).review.fingerprint, stale.fingerprint);
  const replan = review.locator('[data-cv-technology-action="replan"]');
  await captureViewport(replan, page, capture, 'stale');
  await replan.click();
  const plan = review.locator(
    `[data-cv-technology-plan]:not([data-cv-technology-plan="${stale.fingerprint}"])`
  );
  await plan.waitFor();
  const fingerprint = await plan.getAttribute('data-cv-technology-plan');
  const { review: updated } = await storedReview();
  assert.equal(updated.fingerprint, fingerprint);
  assert.deepEqual(updated.sources, stale.sources);
  assert(updated.observed.some(({ spelling }) => spelling === 'Git'));
  assert.equal(await select.isChecked(), false);
  assert.equal(fixture.pairReads.length, 2);
  await page.reload();
  await plan.waitFor();
  await captureViewport(replan, page, capture, 'replanned');
  return true;
};

const verifyEditor = async (browser, flags, captureEvidence = false) => {
  const before = flags.includes('--before');
  const rebuildBefore = flags.includes('--rebuild-before');
  const approveBefore = flags.includes('--approve-before');
  const batchBefore = flags.includes('--batch-before');
  const batchMode = batchBefore || flags.includes('--batch');
  const refreshAfterSave = flags.includes('--refresh-after-save');
  const replanBefore = flags.includes('--replan-before');
  const evidenceBefore = flags.includes('--evidence-before');
  const raceBefore = flags.includes('--evidence-race-before');
  const raceEvidence = raceBefore || flags.includes('--evidence-race');
  const approvalScopeBefore = flags.includes('--approval-scope-before');
  const replanAfterVacancy =
    replanBefore ||
    evidenceBefore ||
    raceEvidence ||
    flags.includes('--replan-after-vacancy-change');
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
  const screenshotDirectory = raceEvidence
    ? 'issue-56-application-evidence-race'
    : replanAfterVacancy
      ? replanBefore
        ? 'issue-56-application-paired-replan'
        : 'issue-56-application-paired-evidence'
      : refreshAfterSave
        ? 'issue-56-application-refresh-after-save'
        : batchMode
          ? 'issue-56-batch-cv-review'
          : approve
            ? 'issue-56-application-review-approval'
            : rebuild
              ? 'issue-56-application-paired-rebuild'
              : 'issue-56-application-bilingual-editor';
  const takeScreenshot = controls.screenshot(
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
  const capture = (name, target) =>
    !replanAfterVacancy || ['before', 'stale', 'replanned'].includes(name)
      ? takeScreenshot(name, target)
      : undefined;
  const shot = async (name) => {
    await editor.evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await capture(name, editor);
  };
  let heldRead;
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
    if (replanBefore) {
      await routePublishedWebBundle(page, '386ed127', [
        'js/src/web/cv-technology-api.js',
        'js/src/web/cv-technology-review.js',
        'js/src/web/cv-technology-state.js',
      ]);
    }
    if (evidenceBefore) {
      await routePublishedWebBundle(page, '7bb34be0', [
        'js/src/web/cv-technology-api.js',
        'js/src/web/cv-technology-review.js',
        'js/src/web/cv-technology-state.js',
      ]);
    }
    if (approvalScopeBefore) {
      await routePublishedWebBundle(page, '69c45bbe', [
        'js/src/web/cv-technology-review.js',
      ]);
    }
    if (raceBefore) {
      await routePublishedWebBundle(page, '298a116a', [
        'js/src/web/cv-technology-review.js',
      ]);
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
    const { native } = fixture;
    await waitForCvSaveObservation({
      page,
      button: prepare,
      receipt: editor.locator('[data-cv-preparation-state="awaiting-save"]'),
      counters: native.counters,
    });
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
    const applicationStatus = /\/api\/vacancies\/application-status(?:\?|$)/u;
    const releaseStatus = Promise.withResolvers();
    const enabledClose = action('close').and(page.locator(':enabled'));
    if (refreshAfterSave) {
      await page.route(
        applicationStatus,
        async (route) => {
          await releaseStatus.promise;
          await route.continue();
        },
        { times: 1 }
      );
    }
    try {
      await Promise.all([
        refreshAfterSave && page.waitForRequest(applicationStatus),
        page.reload(),
      ]);
      await editor.locator('[data-cv-preparation-state="saved"]').waitFor();
      assert.equal(owned.isClosed(), false);
      if (refreshAfterSave) {
        // The saved editor and its application receipt recover independently.
        assert.equal(await enabledClose.count(), 0);
      }
    } finally {
      releaseStatus.resolve();
    }
    await enabledClose.waitFor();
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
        beforeReload: async () => {
          if (replanAfterVacancy && !replanBefore && !evidenceBefore) {
            heldRead = await holdFirstEvidenceRead(page);
          }
        },
      });
      const reviewable =
        rebuilt &&
        (!replanAfterVacancy ||
          (await replanWithNewVacancy(
            fixture,
            review,
            capture,
            replanBefore,
            evidenceBefore,
            heldRead
          )));
      if (reviewable && approve) {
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
    if (replanAfterVacancy && approved) {
      const selected = review.locator('[data-cv-technology-select="ru:about"]');
      assert(await selected.isChecked());
      assert.equal(await selected.isDisabled(), !approvalScopeBefore);
      if (captureEvidence && !raceEvidence) {
        await captureViewport(
          selected,
          page,
          controls.screenshot(
            'docs/screenshots/issue-56-application-paired-approval-scope',
            'approval'
          ),
          approvalScopeBefore ? 'before' : 'after'
        );
      }
    }
    return {
      ownerSaves: 1,
      freshExports: 1,
      pairedExports: fixture.pairReads.length,
      approved,
      ...(replanBefore && { staleApprovalAccepted: true }),
      applicationActions: 0,
    };
  } finally {
    heldRead?.release();
    await fixture.close();
  }
};

export const verifyApplicationBilingualSaveRefresh = (browser) =>
  verifyEditor(browser, [
    '--refresh-after-save',
    '--replan-after-vacancy-change',
  ]);

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await runBrowserScenarios('application-bilingual-editor', [
    (browser) => verifyEditor(browser, process.argv.slice(2), true),
  ]);
}

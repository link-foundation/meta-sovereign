import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvPrepareBrowserFixture } from '../../../experiments/issue-56/cv-prepare-browser-fixture.mjs';
import { routePublishedWebBundle } from '../../../experiments/issue-56/published-web-bundle.mjs';
import { LINO_BINARY, LINO_TEXT } from '../../src/transport/lino.js';
import { wirePost } from './vacancy-routes.mjs';

export const verifyCvPreparationExisting = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvPrepareBrowserFixture(browser, { managedEditor: true });
  const { page, provider } = f;
  const field = provider.locator('textarea');
  const owned = 'Owner draft with a different biography.';
  const panel = page.locator('[data-cv-preparation]');
  const state = (value) =>
    panel.locator(`[data-cv-preparation-state="${value}"]`);
  const wireStart = (type) =>
    wirePost(
      f.base,
      'cv-prepare',
      {
        ...f.data.input,
        requestId: randomUUID(),
        observeSave: true,
        openEditor: true,
        observeExisting: true,
      },
      type
    );
  const counts = () =>
    provider.evaluate(() => ({
      saves: globalThis.fixtureSaves,
      opens: globalThis.fixtureOpeners,
      inputs: globalThis.fixtureInputs,
      cancels: globalThis.fixtureCancels,
    }));
  const shot = async (name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await panel.screenshot({
        path: join(screenshots, `${name}.png`),
        style: '.bottom-nav { visibility: hidden }',
      });
    }
  };
  try {
    if (before) {
      await routePublishedWebBundle(page, '9807bd60', [
        'js/src/web/cv-prepare-panel.js',
        'js/src/web/cv-prepare-state.js',
      ]);
    } else {
      await f.open({ hash: 'unrelated-cv', initialOpen: true });
      await provider.waitForFunction(() => globalThis.fixtureHydrated);
      await field.fill(owned);
      const wrong = await wireStart(LINO_BINARY);
      assert.equal(wrong.value.preparation.state, 'failed');
      assert.equal(wrong.value.preparation.code, 'jobs-cv-draft');
      assert.equal(await field.inputValue(), owned);
    }
    await f.open({ initialOpen: true });
    await provider.waitForFunction(() => globalThis.fixtureHydrated);
    await field.fill(owned);
    const nativeCounts = await counts();
    const navigationCount = f.counters.navigations;
    await page.setViewportSize({ width: 430, height: 900 });
    await page.goto(`${f.base}/#/cv`);
    const dedicated = panel.locator('[data-cv-prepare-open-editor]');
    await dedicated.check();
    if (before) {
      await panel.locator('[data-cv-prepare-change="en:about"]').click();
      await state('failed').waitFor();
      assert.equal(await field.inputValue(), owned);
      assert.equal(await state('failed').getByText('jobs-cv-draft').count(), 1);
      assert.equal(
        await panel.locator('[data-cv-observe-existing]').count(),
        0
      );
      await shot('existing-before');
      return;
    }
    for (const type of [LINO_TEXT, LINO_BINARY]) {
      const { status, value } = await wireStart(type);
      assert.equal(status, 200);
      assert.equal(value.preparation.state, 'awaiting-save');
      assert.equal(value.preparation.observeExisting, true);
      const cancel = await wirePost(
        f.base,
        'cv-prepare-cancel',
        {
          browserSlot: 'jobs',
          requestId: value.preparation.requestId,
        },
        type
      );
      assert.equal(cancel.value.preparation.state, 'observation-stopped');
    }
    await page.reload();
    await dedicated.check();
    await panel.locator('[data-cv-observe-existing="en:about"]').click();
    await state('awaiting-save')
      .getByText('Watching for Save in the open HeadHunter draft.')
      .waitFor();
    assert.equal(await field.inputValue(), owned);
    assert.equal(
      await field.evaluate((node) => node === document.activeElement),
      true
    );
    assert.equal(f.counters.navigations, navigationCount);
    assert.equal(f.exportReads(), 0);
    assert.deepEqual(await counts(), nativeCounts);
    await shot('existing-awaiting-save');
    await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    await state('saved').waitFor();
    assert.equal(
      await state('saved')
        .getByText('The export contains your final edits.')
        .count(),
      1
    );
    const snapshots = await f.runtimeStore.get('jobs-cv-snapshots:jobs');
    assert.equal(
      snapshots.snapshots.find(({ hash }) => hash === f.change.hash).cv.about,
      owned
    );
    assert.deepEqual(await counts(), { ...nativeCounts, saves: 1 });
    assert.equal(f.counters.navigations, navigationCount);
    assert.equal(f.counters.attached, f.counters.detached);
    assert.deepEqual(f.errors, []);
    await page.reload();
    await state('saved')
      .getByText('The export contains your final edits.')
      .waitFor();
    await shot('existing-saved');
    return {
      saves: 1,
      exportReads: f.exportReads(),
      extraNavigations: f.counters.navigations - navigationCount,
    };
  } finally {
    await f.close();
  }
};

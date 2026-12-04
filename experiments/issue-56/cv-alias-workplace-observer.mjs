import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cvWorkplacePrepareBrowserFixture } from './cv-workplace-prepare-browser-fixture.mjs';
import { readCvEditorDocument } from '../../js/src/jobs/cv-watch-document.js';
import { LINO_TEXT } from '../../js/src/transport/lino.js';
import { wirePost } from '../../js/tests/helpers/vacancy-routes.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';

const verifyMembership = async (
  browser,
  { liveShared, savedShared, parent }
) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    followupMode: true,
    dedicatedEditor: true,
    singleTarget: !savedShared,
  });
  try {
    await f.provider.waitForFunction(() => globalThis.fixtureHydrated);
    const other = f.data.sources.find(({ cv }) => cv.language === 'ru');
    const membership = f.provider.locator(
      `[data-qa="profile-resumes-list-checkbox-${other.identity.hash}"]`
    );
    await membership.setChecked(liveShared);
    await f.provider.locator('textarea').fill(f.change.after);
    const draft = await f.provider.evaluate(readCvEditorDocument);
    const before = { ...f.counters };
    const response = await wirePost(
      f.base,
      'cv-prepare',
      {
        ...f.data.input,
        changeId: f.change.id,
        recordId: '123',
        openEditor: true,
        observeExisting: true,
        observeSave: true,
        refreshExportId: 'workplace-alias-refresh',
      },
      LINO_TEXT
    );
    assert.equal(response.status, 200);
    const { preparation } = response.value;
    const screenshotDirectory = process.env.CV_ALIAS_WORKPLACE_SCREENSHOTS;
    if (screenshotDirectory && liveShared) {
      await mkdir(screenshotDirectory, { recursive: true });
      await f.page.setViewportSize({ width: 390, height: 844 });
      await f.page.goto(`${f.base}/#/cv`);
      const state = f.page.locator(
        '[data-cv-preparation] [data-cv-preparation-state]'
      );
      await state.waitFor();
      await state.evaluate((node) => node.scrollIntoView({ block: 'center' }));
      await f.page.screenshot({
        path: join(screenshotDirectory, parent ? 'before.png' : 'after.png'),
      });
    }
    if (liveShared || savedShared) {
      assert.equal(preparation.code, 'jobs-cv-shared');
      assert.equal(preparation.state, 'failed');
      assert.equal(f.counters.reads - before.reads, liveShared ? 0 : 1);
    } else {
      assert.equal(preparation.state, 'awaiting-save');
    }
    assert.equal(preparation.providerSaved, false);
    assert.equal(f.counters.navigations, before.navigations);
    assert.equal(f.counters.saves, 0);
    assert.deepEqual(await f.provider.evaluate(readCvEditorDocument), draft);
    assert.equal(await f.store.get('jobs-cv-snapshots:jobs'), null);
  } finally {
    await f.close();
  }
};

export const verifyCvAliasWorkplaceObserver = async (
  browser,
  { parent = false } = {}
) => {
  await verifyMembership(browser, {
    liveShared: true,
    savedShared: true,
    parent,
  });
  await verifyMembership(browser, { liveShared: false, savedShared: true });
  await verifyMembership(browser, { liveShared: false, savedShared: false });
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await runBrowserScenarios('cv-alias-workplace-observer', [
    (browser) =>
      verifyCvAliasWorkplaceObserver(browser, {
        parent: process.argv.includes('--before'),
      }),
  ]);
}

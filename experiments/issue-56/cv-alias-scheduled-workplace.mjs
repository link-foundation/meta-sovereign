import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { cvWorkplacePrepareBrowserFixture } from './cv-workplace-prepare-browser-fixture.mjs';
import { LINO_TEXT } from '../../js/src/transport/lino.js';
import { wirePost } from '../../js/tests/helpers/vacancy-routes.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';

const verifyWorkplace = async (browser, scenario) => {
  const f = await cvWorkplacePrepareBrowserFixture(browser, {
    followupMode: true,
    dedicatedEditor: true,
    singleTarget: scenario !== 'shared',
  });
  try {
    if (scenario === 'ambiguous') {
      f.followup.duplicateOriginal();
    }
    await f.open({ screen: 'overview' });
    if (scenario === 'owner-draft') {
      f.beforeRead(() =>
        f.provider.evaluate(() => {
          const draft = globalThis.document.createElement('textarea');
          draft.dataset.qa = 'resume-editor-about';
          draft.value = 'Keep this owner draft';
          globalThis.document.body.append(draft);
        })
      );
    }
    const navigationCount = f.counters.navigations;
    const input = {
      ...f.data.input,
      changeId: f.change.id,
      openEditor: true,
      observeSave: true,
      refreshExportId: 'schedule-pair',
    };
    const response = await wirePost(f.base, 'cv-prepare', input, LINO_TEXT);
    assert.equal(response.status, 200);
    const { preparation } = response.value;
    if (scenario === 'ready') {
      assert.equal(preparation.state, 'awaiting-save');
      assert.equal(preparation.resolvedRecordId, '123');
      assert.equal(preparation.recordId, undefined);
      assert.match(f.provider.url(), /\/profile\/edit\/experience\/123\?/u);
      assert.equal(
        await f.provider.locator('textarea').inputValue(),
        f.change.after
      );
      assert.equal(f.counters.navigations - navigationCount, 2);
      assert.equal(f.followup.record('123').job.description, f.change.before);
      const replay = await wirePost(f.base, 'cv-prepare', input, LINO_TEXT);
      assert.deepEqual(replay.value, response.value);
    } else {
      assert.equal(preparation.state, 'failed');
      assert.equal(
        preparation.code,
        {
          shared: 'jobs-cv-shared',
          ambiguous: 'jobs-cv-experience-record-ambiguous',
          'owner-draft': 'jobs-cv-draft',
        }[scenario]
      );
      assert.equal(preparation.resolvedRecordId, undefined);
      assert.equal(f.counters.navigations, navigationCount);
    }
    if (scenario === 'owner-draft') {
      assert.equal(f.counters.reads, 1);
      assert.equal(
        await f.provider.locator('textarea').inputValue(),
        'Keep this owner draft'
      );
    }
    assert.equal(f.counters.saves, 0);
    assert.equal(await f.store.get('jobs-cv-snapshots:jobs'), null);
  } finally {
    await f.close();
  }
};

export const verifyCvAliasScheduledWorkplace = async (browser) => {
  for (const scenario of ['ready', 'shared', 'ambiguous', 'owner-draft']) {
    await verifyWorkplace(browser, scenario);
  }
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await runBrowserScenarios('cv-alias-scheduled-workplace', [
    verifyCvAliasScheduledWorkplace,
  ]);
}

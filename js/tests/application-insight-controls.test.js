import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import {
  applicationBatchFixture,
  batchInput,
} from '../../experiments/issue-56/application-batch-fixture.mjs';
import {
  technologyFixture,
  technologyVacancies,
} from '../../experiments/issue-56/technology-fixture.mjs';
import {
  applicationPanelMarkup,
  successfulApplicationFixtureCommand,
  withApplicationRouteFixture,
} from './helpers/application-controls.mjs';
import { applicationResult } from '../src/jobs/application-result.js';
import { applicationBatchResult } from '../src/jobs/application-batch-data.js';
import { LINO_TEXT, LINO_BINARY } from '../src/transport/lino.js';

const disabled = {
  vacancyInsights: false,
  collectVacancies: true,
  compareResume: true,
  updateResumeAliases: true,
};
const archivedVacancies = (store) =>
  store.query((row) => row.id.startsWith('assignment-vacancy:'));

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `disabling insights retains the native application preview through ${type}`,
    { timeout: 6000 },
    async (t) => {
      const saved = await technologyFixture({ vacancies: [] });
      t.after(saved.close);
      const vacancy = technologyVacancies()[0];
      const f = applicationFixture({
        store: saved.store,
        vacancy: () => vacancy,
        application: { artifactRoot: saved.artifactRoot },
      });
      t.after(() => f.close());
      const request = {
        ...applicationInput,
        ...disabled,
        applicationSearchUrl: `https://hh.ru/search/vacancy?resume=${saved.receipt.hash}`,
      };
      await withApplicationRouteFixture(f, type, async (api) => {
        const receipt = await api.vacancyApplicationOpen(request);
        assert.equal(receipt.vacancyInsights, false);
        assert.equal(receipt.collectVacancies, false);
        assert.equal(receipt.compareResume, false);
        assert.equal(receipt.updateResumeAliases, false);
        assert.equal(receipt.state, 'ready');
        assert.equal(receipt.vacancy.description, vacancy.description);
        assert.equal(receipt.resumeComparison, undefined);
        assert.equal(receipt.resumeAliases, undefined);
        assert.deepEqual(await archivedVacancies(saved.store), []);
        assert.throws(
          () => applicationResult({ ...receipt, compareResume: true }, request),
          { code: 'jobs-application-unconfirmed' }
        );
        await api.vacancyApplicationClose({
          ...request,
          revision: receipt.revision,
        });
        const status = await api.vacancyApplicationStatus(request);
        assert.equal(status.vacancyInsights, false);
        assert.equal(status.vacancy, null);
      });
      assert.equal(f.state.opened, 1);
      assert.equal(f.state.entered, 0);
      assert.equal(f.state.submitted, 0);
    }
  );
  test(
    `batch freezes disabled insights through ${type}`,
    { timeout: 6000 },
    async (t) => {
      const f = applicationBatchFixture(t);
      await withApplicationRouteFixture(f, type, async (api) => {
        const request = {
          ...batchInput,
          ...disabled,
          confirmations: ['send'],
        };
        const start = await api.vacancyApplicationBatchStart(request);
        assert.equal(start.batch.settings.vacancyInsights, false);
        assert.equal(start.batch.settings.collectVacancies, false);
        assert.equal(start.batch.settings.compareResume, false);
        assert.equal(start.batch.settings.updateResumeAliases, false);
        assert.throws(
          () =>
            applicationBatchResult({
              ...start,
              batch: {
                ...start.batch,
                settings: { ...start.batch.settings, collectVacancies: true },
              },
            }),
          { code: 'jobs-application-batch-recovery' }
        );
        const stop = await api.vacancyApplicationBatchStop(batchInput);
        assert.deepEqual(stop.batch.settings, start.batch.settings);
        assert.deepEqual(await archivedVacancies(f.store), []);
        assert.equal(f.state.submitted, 0);
      });
    }
  );
}

test('foreground CLI resolves the master option before its child controls', async (t) => {
  const f = applicationFixture();
  t.after(() => f.close());
  const output = await successfulApplicationFixtureCommand(
    f,
    async function* () {
      yield 'quit';
    },
    { 'collect-vacancies': true, 'compare-resume': true },
    { applicationConfiguration: { env: { VACANCY_INSIGHTS: 'false' } } }
  );
  assert.equal(output[0].vacancyInsights, false);
  assert.equal(output[0].collectVacancies, false);
  assert.equal(output[0].compareResume, false);
  assert.deepEqual(await archivedVacancies(f.store), []);
});

test('an explicit enable takes precedence over the environment and preserves a child opt-out', async (t) => {
  const f = applicationFixture();
  t.after(() => f.close());
  const output = await successfulApplicationFixtureCommand(
    f,
    async function* () {
      yield 'quit';
    },
    { 'vacancy-insights': true, 'no-compare-resume': true },
    { applicationConfiguration: { env: { VACANCY_INSIGHTS: 'false' } } }
  );
  assert.equal(output[0].vacancyInsights, true);
  assert.equal(output[0].collectVacancies, true);
  assert.equal(output[0].compareResume, false);
  assert.equal((await archivedVacancies(f.store)).length, 1);
});

test('four localized panels disable child settings and keep the preview route available', () => {
  for (const locale of ['en', 'ru', 'zh', 'hi']) {
    const markup = applicationPanelMarkup(
      { options: disabled, selected: { url: applicationInput.url } },
      locale
    );
    assert.match(markup, /data-application-option="vacancyInsights"/u);
    for (const option of [
      'collectVacancies',
      'compareResume',
      'updateResumeAliases',
    ]) {
      assert.match(
        markup,
        new RegExp(
          `<input[^>]*disabled[^>]*data-application-option="${option}"`,
          'u'
        )
      );
    }
    assert.match(markup, /data-application-option="applyFromVacancyPage"/u);
    assert.doesNotMatch(markup, />application\./u);
  }
});

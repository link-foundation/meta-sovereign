import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import {
  technologyFixture,
  technologyVacancies,
} from '../../experiments/issue-56/technology-fixture.mjs';
import { createVacancyService } from '../src/jobs/service.js';
import {
  applicationPanelMarkup,
  successfulApplicationFixtureCommand,
  withApplicationRouteFixture,
} from './helpers/application-controls.mjs';
import { LINO_TEXT, LINO_BINARY } from '../src/transport/lino.js';
import { applicationResult } from '../src/jobs/application-result.js';

const setup = async (t, options = {}) => {
  const saved = await technologyFixture({ vacancies: [], ...options });
  t.after(saved.close);
  const vacancy = technologyVacancies()[0];
  const application = applicationFixture({
    store: saved.store,
    application: { artifactRoot: saved.artifactRoot },
    vacancy: () => vacancy,
  });
  t.after(() => application.close());
  return {
    application,
    saved,
    input: {
      ...applicationInput,
      applicationSearchUrl: `https://hh.ru/search/vacancy?resume=${saved.receipt.hash}`,
    },
  };
};

test(
  'application review compares its vacancy with the verified search résumé and recovers without provider actions',
  { timeout: 5000 },
  async (t) => {
    const { application, input, saved } = await setup(t);
    const opened = await application.service['application-open'](input);
    assert.equal(opened.state, 'ready');
    assert.equal(opened.resumeComparison?.state, 'compared');
    assert.equal(opened.resumeComparison.resume.hash, saved.receipt.hash);
    assert(opened.resumeComparison.mentioned.includes('PostgreSQL'));
    assert(opened.resumeComparison.requiredMissing.includes('React Native'));
    assert(opened.resumeComparison.preferredMissing.includes('Docker'));
    assert.equal(application.state.entered, 0);
    assert.equal(application.state.submitted, 0);
    assert.throws(
      () =>
        applicationResult(
          {
            ...opened,
            resumeComparison: {
              ...opened.resumeComparison,
              hash: 'another-resume',
            },
          },
          input
        ),
      { code: 'jobs-application-unconfirmed' }
    );
    await application.service.stop();
    const reopened = createVacancyService(application.serviceOptions);
    t.after(() => reopened.stop());
    const status = await reopened['application-status'](input);
    assert.deepEqual(status.resumeComparison, opened.resumeComparison);
    assert.equal(application.state.opened, 1);
    for (const locale of ['en', 'ru', 'zh', 'hi']) {
      const html = applicationPanelMarkup(
        { receipt: status, options: {} },
        locale
      );
      assert.match(html, /data-application-resume-comparison="compared"/u);
      assert.match(html, /React Native/u);
      assert.doesNotMatch(html, />application\./u);
    }
  }
);

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `comparison uses RAM with disabled collection and preserves its enable setting via ${type}`,
    { timeout: 5000 },
    async (t) => {
      const { application, input, saved } = await setup(t);
      await withApplicationRouteFixture(application, type, async (api) => {
        const request = {
          ...input,
          compareResume: true,
          collectVacancies: false,
        };
        const receipt = await api.vacancyApplicationOpen(request);
        assert.equal(receipt.compareResume, true);
        assert.equal(receipt.resumeComparison.state, 'compared');
        const rows = await saved.store.query(
          (row) =>
            row.id.startsWith('secret:jobs-application:') ||
            row.id.startsWith('assignment-vacancy:')
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0].resumeComparison, null);
        assert.equal(rows[0].vacancy, null);
        assert.equal(
          (await api.vacancyApplicationStatus(request)).resumeComparison.state,
          'compared'
        );
      });
      const status = await application.service['application-status'](input);
      assert.equal(status.resumeComparison, undefined);
    }
  );
}

test(
  'a tampered export yields unavailable without falling back to another résumé',
  { timeout: 5000 },
  async (t) => {
    const { application, input, saved } = await setup(t);
    await writeFile(join(saved.folder, 'resume.json'), '{}');
    const receipt = await application.service['application-open'](input);
    assert.deepEqual(receipt.resumeComparison, {
      state: 'unavailable',
      hash: saved.receipt.hash,
    });
    assert.equal(receipt.state, 'ready');
    assert.equal(application.state.entered, 0);
  }
);

test(
  'foreground CLI disables the comparison through COMPARE_RESUME',
  { timeout: 5000 },
  async (t) => {
    const { application, input } = await setup(t);
    const output = await successfulApplicationFixtureCommand(
      application,
      async function* () {
        yield 'quit';
      },
      { 'application-search-url': input.applicationSearchUrl },
      { applicationConfiguration: { env: { COMPARE_RESUME: 'false' } } }
    );
    assert.equal(output[0].compareResume, false);
    assert.equal(output[0].resumeComparison, undefined);
  }
);

import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import {
  technologyFixture,
  technologyCv,
  technologyVacancies,
  seedPostgresCatalogAlias,
  cvWithPostgresAlias,
} from '../../experiments/issue-56/technology-fixture.mjs';
import { resumeExportReceipt } from '../../experiments/issue-56/resume-export-fixture.mjs';
import { createVacancyService } from '../src/jobs/service.js';
import {
  applicationPanelMarkup,
  successfulApplicationFixtureCommand,
  withApplicationRouteFixture,
} from './helpers/application-controls.mjs';
import { LINO_TEXT, LINO_BINARY, decodeWire } from '../src/transport/lino.js';
import { applicationResult } from '../src/jobs/application-result.js';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { wirePost } from './helpers/vacancy-routes.mjs';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { bilingualApplicationCv } from '../../experiments/issue-56/cv-technology-fixture.mjs';

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `an active application admits an approved bilingual workplace change in a dedicated editor via ${type}`,
    { timeout: 5000 },
    async (t) => {
      const selected = 'en:jobs.0.description';
      const cv = await cvPrepareFixture({
        selected: [selected, 'ru:jobs.0.description'],
        sourceCv: bilingualApplicationCv,
      });
      t.after(cv.close);
      const admitted = [];
      const application = applicationFixture({
        store: cv.store,
        application: { artifactRoot: cv.artifactRoot },
        vacancy: () => technologyVacancies()[0],
      });
      t.after(() => application.close());
      application.serviceOptions.artifactRoot = cv.artifactRoot;
      application.serviceOptions.cvPrepare = {
        openEditor: async ({ sourceSlot, hash, language, signal, phase }) => {
          admitted.push({ sourceSlot, hash, language });
          await phase('waiting-login');
          await delay(5000, undefined, { signal });
        },
      };
      const hash = cv.sources.find((source) => source.cv.language === 'en')
        .identity.hash;
      await withApplicationRouteFixture(application, type, async (api) => {
        const opened = await api.vacancyApplicationOpen({
          ...applicationInput,
          applicationSearchUrl: `https://hh.ru/search/vacancy?resume=${hash}`,
        });
        assert(opened.active);
        assert.equal(opened.resumeAliases.aliases[0].spelling, 'Postgres');
        const request = {
          ...cv.input,
          reviewKind: 'application-bilingual',
          applicationUrl: opened.url,
          applicationRequestId: opened.requestId,
          changeId: selected,
          recordId: '44',
          observeSave: true,
          openEditor: true,
        };
        assert.match(
          cv.review.report.changes.find(({ id }) => id === selected).after,
          /PostgreSQL \(Postgres\)/u
        );
        await assert.rejects(
          api.vacancyCvPrepare({ ...request, openEditor: false }),
          {
            code: 'jobs-cv-options',
          }
        );
        const wrongApplication = await api.vacancyCvPrepare({
          ...request,
          requestId: 'wrong-application',
          applicationRequestId: 'another-application',
        });
        assert.equal(wrongApplication.preparation.code, 'jobs-busy');
        const unrelatedChange = await api.vacancyCvPrepare({
          ...request,
          requestId: 'spelling-already-present',
          changeId: 'ru:jobs.0.description',
        });
        assert.equal(unrelatedChange.preparation.code, 'jobs-cv-conflict');
        assert.deepEqual(admitted, []);
        const waiting = await api.vacancyCvPrepare(request);
        assert.equal(waiting.preparation.state, 'waiting-login');
        assert.equal(waiting.preparation.editorBrowserSlot, 'cv-aliases');
        assert.deepEqual(admitted, [
          { sourceSlot: 'jobs', hash, language: 'en' },
        ]);
        const stopped = await api.vacancyCvPrepareCancel(request);
        assert.equal(stopped.preparation.state, 'observation-stopped');
        assert.equal(
          (
            await api.vacancyApplicationStatus({
              url: opened.url,
              requestId: opened.requestId,
              browserSlot: opened.browserSlot,
            })
          ).active,
          true
        );
      });
      assert.equal(application.state.entered, 0);
      assert.equal(application.state.submitted, 0);
    }
  );
}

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
    assert.deepEqual(opened.resumeAliases, {
      state: 'review',
      hash: saved.receipt.hash,
      resume: opened.resumeComparison.resume,
      catalogRevision: opened.resumeComparison.catalogRevision,
      aliases: [{ canonical: 'PostgreSQL', spelling: 'Postgres' }],
    });
    assert.equal(application.state.entered, 0);
    assert.equal(application.state.submitted, 0);
    assert.throws(
      () =>
        applicationResult(
          {
            ...opened,
            resumeAliases: {
              ...opened.resumeAliases,
              aliases: [{ canonical: 'PostgreSQL', spelling: 'PostgreSQL' }],
            },
          },
          input
        ),
      { code: 'jobs-application-unconfirmed' }
    );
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
    assert.deepEqual(status.resumeAliases, opened.resumeAliases);
    assert.equal(application.state.opened, 1);
    for (const locale of ['en', 'ru', 'zh', 'hi']) {
      const html = applicationPanelMarkup(
        { receipt: status, options: {} },
        locale
      );
      assert.match(html, /data-application-resume-comparison="compared"/u);
      assert.match(html, /React Native/u);
      assert.match(html, /data-application-resume-aliases="review"/u);
      assert.match(html, /PostgreSQL \(Postgres\)/u);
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
        assert.equal(receipt.resumeAliases.state, 'review');
        const rows = await saved.store.query(
          (row) =>
            row.id.startsWith('secret:jobs-application:') ||
            row.id.startsWith('assignment-vacancy:')
        );
        assert.equal(rows.length, 1);
        assert.equal(rows[0].resumeComparison, null);
        assert.equal(rows[0].resumeAliases, null);
        assert.equal(rows[0].vacancy, null);
        assert.equal(
          (await api.vacancyApplicationStatus(request)).resumeComparison.state,
          'compared'
        );
      });
      const status = await application.service['application-status'](input);
      assert.equal(status.resumeComparison, undefined);
      assert.equal(status.resumeAliases, undefined);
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
    assert.equal(output[0].resumeAliases.state, 'review');
  }
);

test('foreground CLI resolves the alias switch independently from comparison', async (t) => {
  const { application, input } = await setup(t);
  const output = await successfulApplicationFixtureCommand(
    application,
    async function* () {
      yield 'quit';
    },
    { 'application-search-url': input.applicationSearchUrl },
    { applicationConfiguration: { env: { UPDATE_RESUME_ALIASES: 'false' } } }
  );
  assert.equal(output[0].updateResumeAliases, false);
  assert.equal(output[0].resumeAliases, undefined);
  assert.equal(output[0].resumeComparison.state, 'compared');
  assert.equal(application.state.entered, 0);
  assert.equal(application.state.submitted, 0);
});

test('a spelling already present in the selected résumé creates no suggestion', async (t) => {
  const cv = technologyCv();
  cv.skills.push('Postgres');
  const { application, input } = await setup(t, { cv });
  const receipt = await application.service['application-open'](input);
  assert.equal(receipt.resumeAliases.state, 'no-changes');
  assert.deepEqual(receipt.resumeAliases.aliases, []);
  assert.equal(application.state.entered, 0);
});

test('a saved vacancy alias suggestion provides an exact About diff without opening a native editor', async (t) => {
  const { application, input, saved } = await setup(t);
  await application.service['application-open'](input);
  const { review } =
    await application.service['application-alias-review'](input);
  assert.equal(review.change.hash, saved.receipt.hash);
  assert.equal(review.change.id, 'en:about');
  assert.equal(review.change.before, saved.cv.about);
  assert.equal(
    review.change.after,
    saved.cv.about.replace('PostgreSQL', 'PostgreSQL (Postgres)')
  );
  assert.match(review.fingerprint, /^[a-f0-9]{64}$/u);
  assert.deepEqual(
    await application.service['application-alias-review'](input),
    { review }
  );
  await assert.rejects(
    application.service['application-alias-review']({
      ...input,
      requestId: 'stale-request',
    }),
    { code: 'jobs-application-conflict' }
  );
  assert.equal(application.state.opened, 1);
  assert.equal(application.state.entered, 0);
});

test('a vacancy alias with verified workplace evidence remains actionable when About omits the canonical name', async (t) => {
  const cv = technologyCv();
  cv.about = 'I build reliable services.\n\nI write technical guides.';
  const { application, input, saved } = await setup(t, { cv });
  const opened = await application.service['application-open'](input);
  assert.deepEqual(opened.resumeAliases.aliases, [
    { canonical: 'PostgreSQL', spelling: 'Postgres' },
  ]);
  const { review } =
    await application.service['application-alias-review'](input);
  assert.equal(review.change.hash, saved.receipt.hash);
  assert.equal(review.change.before, cv.about);
  assert.equal(
    review.change.after,
    `${cv.about}\n\nTechnical Skills\nTechnologies:\nPostgreSQL (Postgres)`
  );
  assert.equal(application.state.opened, 1);
  assert.equal(application.state.entered, 0);
});

test('new vacancy spellings extend existing verified aliases in About and preserve other text', async (t) => {
  const cv = cvWithPostgresAlias();
  const { application, input, saved } = await setup(t, { cv });
  await seedPostgresCatalogAlias(saved.store);
  const opened = await application.service['application-open'](input);
  assert.deepEqual(opened.resumeAliases.aliases, [
    { canonical: 'PostgreSQL', spelling: 'Postgres' },
  ]);
  const { review } =
    await application.service['application-alias-review'](input);
  assert.equal(review.change.before, cv.about);
  assert.equal(
    review.change.after,
    'Built PostgreSQL (Postgre SQL, Postgres) services with React (rendering).'
  );
  assert.equal(application.state.entered, 0);
});

test('a descriptive parenthesis remains unchanged in an About alias review', async (t) => {
  const cv = technologyCv();
  cv.about =
    'Built PostgreSQL (on managed PostgreSQL infrastructure) services.';
  const { application, input } = await setup(t, { cv });
  const opened = await application.service['application-open'](input);
  assert.equal(opened.resumeAliases.state, 'review');
  assert.deepEqual(
    await application.service['application-alias-review'](input),
    { review: null }
  );
  assert.equal(application.state.entered, 0);
});

test('a vacancy alias extends a localized technology list and preserves unrelated About text', async (t) => {
  const cv = technologyCv();
  cv.language = 'ru';
  cv.about =
    'Работаю с командами.\n\nТехнические навыки\nЯзыки:\nJavaScript\nТехнологии:\nReact\n\nЛичные:\nЛюблю изучать новые языки.';
  const { application, input, saved } = await setup(t, {
    cv,
    receipt: { ...resumeExportReceipt('russian'), language: 'ru' },
  });
  const opened = await application.service['application-open'](input);
  assert.equal(opened.resumeAliases.state, 'review');
  const { review } =
    await application.service['application-alias-review'](input);
  assert.equal(review.change.hash, saved.receipt.hash);
  assert.equal(review.change.before, cv.about);
  assert.equal(
    review.change.after,
    cv.about.replace('\nReact\n', '\nPostgreSQL (Postgres), React\n')
  );
  assert.equal(application.state.entered, 0);
});

test('an unclassified About section keeps new alias material in review', async (t) => {
  const cv = technologyCv();
  cv.about = 'My bio.\n\nTechnical Skills\nUnclassified personal prose.';
  const { application, input } = await setup(t, { cv });
  const opened = await application.service['application-open'](input);
  assert.equal(opened.resumeAliases.state, 'review');
  assert.deepEqual(
    await application.service['application-alias-review'](input),
    { review: null }
  );
  assert.equal(application.state.entered, 0);
});

test('only an observed empty About field allows a new vacancy alias section', async (t) => {
  for (const aboutObserved of [true, false]) {
    const cv = { ...technologyCv(), about: '', aboutObserved };
    const { application, input } = await setup(t, { cv });
    const opened = await application.service['application-open'](input);
    assert.equal(opened.resumeAliases.state, 'review');
    const { review } =
      await application.service['application-alias-review'](input);
    if (aboutObserved) {
      assert.equal(review.change.before, '');
      assert.equal(
        review.change.after,
        'Technical Skills\nTechnologies:\nPostgreSQL (Postgres)'
      );
    } else {
      assert.equal(review, null);
    }
    assert.equal(application.state.entered, 0);
  }
});

test('the foreground CLI derives the same About draft by exact request identity', async (t) => {
  const { application, input, saved } = await setup(t);
  const opened = await application.service['application-open'](input);
  await application.service['application-close']({
    ...input,
    revision: opened.revision,
  });
  const commands = createVacancyCommands({
    ...application.serviceOptions,
    openStore: async () => application.store,
  });
  const receipts = [];
  assert.equal(
    await commands['vacancies-application-alias-review'](
      {
        url: opened.url,
        'request-id': opened.requestId,
        'browser-slot': opened.browserSlot,
      },
      (line) => receipts.push(decodeWire(line))
    ),
    0
  );
  assert.equal(receipts[0].review.change.before, saved.cv.about);
  assert.match(receipts[0].review.change.after, /PostgreSQL \(Postgres\)/u);
  assert.equal(receipts[0].review.requestId, opened.requestId);
  assert.equal(application.state.opened, 1);
});

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `opening an independent editor exposes login and cancellation via ${type}`,
    { timeout: 5000 },
    async (t) => {
      const { application, input, saved } = await setup(t);
      const admitted = [];
      application.serviceOptions.cvPrepare = {
        attach: async () =>
          assert.fail('the managed editor owns the attachment'),
        openEditor: async ({ sourceSlot, hash, language, signal, phase }) => {
          admitted.push({ sourceSlot, hash, language });
          await phase('waiting-login');
          await delay(5000, undefined, { signal });
          assert.fail('the login wait should be cancelled');
        },
      };
      await withApplicationRouteFixture(application, type, async (api) => {
        const current = await api.vacancyApplicationOpen(input);
        const identity = {
          url: current.url,
          requestId: current.requestId,
          browserSlot: current.browserSlot,
        };
        const { review } = await api.vacancyApplicationAliasReview(
          identity,
          current.resumeAliases
        );
        const request = {
          requestId: 'managed-editor',
          reviewKind: 'application-alias',
          applicationUrl: identity.url,
          applicationRequestId: identity.requestId,
          browserSlot: identity.browserSlot,
          fingerprint: review.fingerprint,
          changeId: review.change.id,
          observeSave: true,
          openEditor: true,
        };
        await assert.rejects(
          api.vacancyCvPrepare({ ...request, targetId: 'existing' }),
          { code: 'jobs-cv-options' }
        );
        await assert.rejects(
          api.vacancyCvPrepare({
            ...request,
            editorBrowserSlot: 'user-browser',
          }),
          { code: 'jobs-cv-options' }
        );
        const waiting = await api.vacancyCvPrepare(request);
        assert.equal(waiting.preparation.openEditor, true);
        assert.equal(waiting.preparation.editorBrowserSlot, 'cv-aliases');
        assert.equal(waiting.preparation.state, 'waiting-login');
        assert.deepEqual(admitted, [
          {
            sourceSlot: current.browserSlot,
            hash: saved.receipt.hash,
            language: 'en',
          },
        ]);
        const stopped = await api.vacancyCvPrepareCancel(request);
        assert.equal(stopped.preparation.state, 'observation-stopped');
        assert.equal(stopped.preparation.providerSaved, false);
        assert.equal(
          (await api.vacancyApplicationStatus(identity)).active,
          true
        );
      });
    }
  );

  test(`an exact About review can use a separate editor or wait for application Close via ${type}`, async (t) => {
    const { application, input, saved } = await setup(t);
    const attached = [];
    const slots = [];
    let detached = 0;
    application.serviceOptions.cvPrepare = {
      attach: async ({ browserSlot, sourceBrowserSlot }) => {
        slots.push({ browserSlot, sourceBrowserSlot });
        return { detach: async () => detached++ };
      },
      prepare: async ({ change, phase, withPrepared }) => {
        await phase('opening');
        attached.push(change);
        return withPrepared({});
      },
      observeSave: async ({ options, signal, update }) => {
        if (!options.editorBrowserSlot) {
          return { state: 'owner-cancelled' };
        }
        await update({ state: 'awaiting-save' });
        signal.throwIfAborted();
        await new Promise((resolve) =>
          signal.addEventListener('abort', resolve, { once: true })
        );
        return { state: 'observation-stopped' };
      },
    };
    await withApplicationRouteFixture(application, type, async (api, base) => {
      const opened = await api.vacancyApplicationOpen(input);
      const identity = {
        url: opened.url,
        requestId: opened.requestId,
        browserSlot: opened.browserSlot,
      };
      const path = `/api/vacancies/application-alias-review?${new URLSearchParams(identity)}`;
      const foreign = await fetch(`${base}${path}`, {
        headers: {
          origin: 'https://other.invalid',
          'sec-fetch-site': 'cross-site',
        },
      });
      assert.equal(foreign.status, 403);
      await foreign.arrayBuffer();
      const own = await fetch(`${base}${path}`, { headers: { accept: type } });
      assert.equal(own.headers.get('cache-control'), 'no-store');
      await own.arrayBuffer();
      const { review } = await api.vacancyApplicationAliasReview(
        identity,
        opened.resumeAliases
      );
      const preparation = {
        reviewKind: 'application-alias',
        applicationUrl: identity.url,
        applicationRequestId: identity.requestId,
        browserSlot: identity.browserSlot,
        fingerprint: review.fingerprint,
        changeId: review.change.id,
        observeSave: true,
      };
      const busy = await api.vacancyCvPrepare({
        ...preparation,
        requestId: 'application-owns-browser',
      });
      assert.equal(busy.preparation.code, 'jobs-busy');
      assert.deepEqual(attached, []);
      await assert.rejects(
        api.vacancyCvPrepare({
          ...preparation,
          requestId: 'same-editor',
          editorBrowserSlot: identity.browserSlot,
        }),
        { code: 'jobs-cv-options' }
      );
      const separate = {
        ...preparation,
        requestId: 'separate-editor',
        editorBrowserSlot: 'cv-editor',
      };
      const wrongOwner = await api.vacancyCvPrepare({
        ...separate,
        requestId: 'wrong-owner',
        applicationRequestId: 'other-application',
      });
      assert.equal(wrongOwner.preparation.code, 'jobs-busy');
      const armed = await api.vacancyCvPrepare(separate);
      assert.equal(armed.preparation.state, 'awaiting-save');
      assert.equal(armed.preparation.editorBrowserSlot, 'cv-editor');
      assert.deepEqual(slots, [
        { browserSlot: 'cv-editor', sourceBrowserSlot: identity.browserSlot },
      ]);
      assert.deepEqual(
        await api.vacancyCvPrepareStatus({ browserSlot: identity.browserSlot }),
        armed
      );
      const current = await api.vacancyApplicationRead({
        ...identity,
        revision: opened.revision,
      });
      assert.equal(current.active, true);
      await api.vacancyApplicationClose({
        ...identity,
        revision: current.revision,
      });
      const competing = await wirePost(
        base,
        'application-open',
        { ...input, requestId: 'other-application' },
        type
      );
      assert.equal(competing.status, 409);
      assert.equal(competing.value.code, 'jobs-busy');
      const stopped = await api.vacancyCvPrepareCancel(separate);
      assert.equal(stopped.preparation.state, 'observation-stopped');
      assert.equal(stopped.preparation.editorBrowserSlot, 'cv-editor');
      assert.equal(detached, 1);
      await assert.rejects(
        api.vacancyCvPrepare({
          ...preparation,
          requestId: 'no-native-observation',
          observeSave: false,
        }),
        { code: 'jobs-cv-options' }
      );
      const stale = await api.vacancyCvPrepare({
        ...preparation,
        requestId: 'unknown-application',
        applicationRequestId: 'old-application',
      });
      assert.equal(stale.preparation.state, 'failed');
      assert.equal(stale.preparation.code, 'jobs-application-conflict');
      const changed = await api.vacancyCvPrepare({
        ...preparation,
        requestId: 'altered-fingerprint',
        fingerprint: '0'.repeat(64),
      });
      assert.equal(changed.preparation.code, 'jobs-cv-conflict');
      assert.deepEqual(attached, [review.change]);
      const exact = await api.vacancyCvPrepare({
        ...preparation,
        requestId: 'exact-about-diff',
      });
      assert.equal(exact.preparation.state, 'owner-cancelled');
      assert.equal(exact.preparation.applicationRequestId, identity.requestId);
      assert.equal(exact.preparation.providerSaved, false);
      assert.equal(exact.preparation.hash, saved.receipt.hash);
      assert.deepEqual(attached, [review.change, review.change]);
      assert.equal(detached, 2);
      const status = await api.vacancyCvPrepareStatus({
        browserSlot: identity.browserSlot,
      });
      assert.deepEqual(status, exact);
      assert.equal(application.state.entered, 0);
      assert.equal(application.state.submitted, 0);
    });
  });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { saveFreshReviewExport } from '../../experiments/issue-56/experience-review-fixture.mjs';
import { createVacancyApi } from '../src/web/vacancy-api.js';
import { createVacancyService } from '../src/jobs/service.js';
import { createCvTechnologyService } from '../src/jobs/cv-technology-service.js';
import { storedVacancies } from '../src/jobs/technology-service.js';
import { cvAliasAuditFor } from '../src/jobs/cv-alias-audit.js';
import { resumeExportOptions } from '../src/jobs/resume-export-options.js';
import { startServer } from '../src/server/index.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { wirePost, withRoutes } from './helpers/vacancy-routes.mjs';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { applicationCvControl } from '../src/cli/application-cv-command.js';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import { bilingualApplicationCv } from '../../experiments/issue-56/cv-technology-fixture.mjs';
import { technologyVacancies } from '../../experiments/issue-56/technology-fixture.mjs';
import { withApplicationRouteFixture } from './helpers/application-controls.mjs';
import {
  gate,
  searchFixture,
} from '../../experiments/issue-56/vacancy-fixture.mjs';

const savedAt = '2026-11-13T00:00:00.000Z';

const verifyForeignExportRefusals = async (control, requestId, opened) => {
  for (const foreign of [
    { ...opened, requestId: 'another-application' },
    { ...opened, url: 'https://hh.ru/vacancy/9999' },
    { ...opened, browserSlot: 'another-slot' },
  ]) {
    await assert.rejects(
      async () => control(`cv-export-stop ${requestId}`, foreign),
      {
        code: 'jobs-export-conflict',
      }
    );
  }
};

const recordSave = async (fixture, source, browserSlot = 'jobs') => {
  await fixture.store.put({
    id: `jobs-cv-snapshots:${browserSlot}`,
    version: 1,
    browserSlot,
    snapshots: [
      {
        hash: source.identity.hash,
        sha256: source.identity.sha256,
        cv: source.cv,
        savedAt,
        attemptId: randomUUID(),
        evidence: 'verified-owner-save-native-export',
      },
    ],
  });
};

test('paired evidence reports the exact newer verified Save without replacing its reviewed exports', async (t) => {
  const f = await cvPrepareFixture();
  t.after(f.close);
  const service = createVacancyService({
    store: f.store,
    artifactRoot: f.artifactRoot,
  });
  t.after(() => service.stop());
  const { fingerprint, sources } = f.review;
  const query = { browserSlot: 'jobs', fingerprint };
  assert.deepEqual(await service['technology-review-evidence'](query), {
    fingerprint,
    state: 'current',
  });
  await recordSave(f, sources[0], 'another-slot');
  assert.equal(
    (await service['technology-review-evidence'](query)).state,
    'current'
  );
  await recordSave(f, sources[0]);
  assert.deepEqual(await service['technology-review-evidence'](query), {
    fingerprint,
    state: 'stale',
    refreshAfter: savedAt,
  });
  assert.equal(
    (await service['technology-review-stored'](query)).review.fingerprint,
    fingerprint
  );
});

test(
  'paired evidence holds for a verified Save recorded during the vacancy scan',
  { timeout: 5000 },
  async (t) => {
    const f = await cvPrepareFixture();
    t.after(f.close);
    const scanning = gate();
    const finishScan = gate();
    t.after(finishScan.resolve);
    const readError = new Error('Oops, the vacancy archive is unavailable');
    let rejectScan = false;
    const service = createCvTechnologyService({
      store: f.store,
      artifactRoot: f.artifactRoot,
      read: (operation) => operation(),
      readVacancies: async () => {
        if (rejectScan) {
          throw readError;
        }
        scanning.resolve();
        await finishScan.promise;
        return (await storedVacancies(f.store)).entries;
      },
    });
    const { fingerprint, sources } = f.review;
    const query = { browserSlot: 'jobs', fingerprint };
    rejectScan = true;
    await assert.rejects(
      service['technology-review-evidence'](query),
      readError
    );
    rejectScan = false;
    const response = service['technology-review-evidence'](query);
    await Promise.race([scanning.promise, response]);
    try {
      await recordSave(f, sources[0]);
    } finally {
      finishScan.resolve();
    }
    const stale = {
      fingerprint,
      state: 'stale',
      refreshAfter: savedAt,
    };
    assert.deepEqual(await response, stale);
    rejectScan = true;
    assert.deepEqual(await service['technology-review-evidence'](query), stale);
  }
);

const standaloneSaveRefreshFixture = async (
  t,
  { openEditor, beforeExport } = {}
) => {
  const ownerSave = gate();
  const f = await cvPrepareFixture({
    ...(openEditor && { openEditor: (options) => openEditor(f, options) }),
    observeSave: async ({ change, signal, update }) => {
      await update({ state: 'awaiting-save' });
      signal.addEventListener('abort', ownerSave.resolve, { once: true });
      try {
        await ownerSave.promise;
      } finally {
        signal.removeEventListener('abort', ownerSave.resolve);
      }
      signal.throwIfAborted();
      const source = f.review.sources.find(
        ({ identity }) => identity.hash === change.hash
      );
      await recordSave(f, source);
      return {
        state: 'saved',
        ownerSave: {
          savedAt,
          proposalRetained: false,
          exports: [{ hash: change.hash, sha256: source.identity.sha256 }],
        },
      };
    },
  });
  t.after(f.close);
  f.prepare(({ withPrepared }) => withPrepared({ raw: { kind: 'about' } }));
  let reads = 0;
  const readResumeExports = async (options, progress) => {
    reads++;
    assert.equal(f.calls.detached, 1);
    await beforeExport?.(options);
    assert.deepEqual(
      options.resumes,
      f.review.sources.map(({ identity }) => identity.hash)
    );
    await progress({ total: 2 });
    for (const { identity, cv } of f.review.sources) {
      await progress({
        result: await saveFreshReviewExport(f, identity.hash, {
          ...cv,
          about:
            identity.language === 'en'
              ? 'Owner retained their revised biography.'
              : cv.about,
        }),
      });
    }
  };
  const input = {
    ...f.input,
    observeSave: true,
    refreshExportId: 'standalone-owner-save-export',
  };
  const options = {
    artifactRoot: f.artifactRoot,
    cvPrepare: f.cvPrepare,
    readResumeExports,
  };
  return { f, input, ownerSave, options, reads: () => reads };
};

test(
  'standalone refresh waits for a verified owner Save and editor release before rebuilding its exact pair',
  { timeout: 5000 },
  async (t) => {
    const { f, input, ownerSave, options, reads } =
      await standaloneSaveRefreshFixture(t);
    const service = createVacancyService({ store: f.store, ...options });
    t.after(() => service.stop());
    const armed = await service['cv-prepare'](input);
    assert.equal(armed.preparation.state, 'awaiting-save');
    assert.equal(reads(), 0);
    ownerSave.resolve();
    const saved = await service['cv-prepare-drain'](input);
    assert.equal(saved.preparation.providerSaved, true);
    assert.deepEqual(saved.preparation.refreshExport, { state: 'started' });
    const exported = await service['resume-export-drain']({
      requestId: input.refreshExportId,
    });
    assert.equal(exported.state, 'completed');
    assert.equal(exported.reviewRefresh.state, 'rebuilt');
    const { review } = await service['technology-review-stored']({
      browserSlot: 'jobs',
    });
    assert.equal(review.fingerprint, exported.reviewRefresh.fingerprint);
    assert.deepEqual(review.selected, []);
    assert.equal(
      review.sources.find(({ cv }) => cv.language === 'en').cv.about,
      'Owner retained their revised biography.'
    );
    assert.deepEqual(await service['cv-prepare'](input), saved);
    assert.equal(reads(), 1);
  }
);

for (const { admitted, manual } of [
  { admitted: false, manual: false },
  { admitted: true, manual: false },
  { admitted: false, manual: true },
  { admitted: true, manual: true },
]) {
  test(
    `standalone maintenance recovers a verified ${manual ? 'owner-armed' : 'scheduled'} Save ${admitted ? 'without replaying an admitted export' : 'before paired export admission'}`,
    { timeout: 5000 },
    async (t) => {
      const { f, input, options, reads } = await standaloneSaveRefreshFixture(
        t,
        {
          openEditor: () =>
            assert.fail('A verified Save must not open the editor again'),
          beforeExport: ({ dedicated }) => assert.equal(dedicated, true),
        }
      );
      const requestId = manual
        ? input.requestId
        : `cv-alias-${input.fingerprint}`;
      const refreshExportId = manual
        ? input.refreshExportId
        : `cv-alias-export-${input.fingerprint}`;
      const source = f.review.sources.find(({ cv }) => cv.language === 'en');
      const { hash, sha256 } = source.identity;
      await recordSave(f, source);
      f.calls.detached = 1;
      await f.store.put({
        ...input,
        id: `jobs-cv-prepare:${requestId}`,
        version: 1,
        requestId,
        refreshExportId,
        openEditor: true,
        state: 'saved',
        code: null,
        hash,
        language: 'en',
        providerSaved: true,
        ownerSave: {
          savedAt,
          proposalRetained: false,
          exports: [{ hash, sha256 }],
        },
        startedAt: savedAt,
        updatedAt: savedAt,
      });
      await f.store.put({
        id: `jobs-cv-prepare-latest:${input.browserSlot}`,
        requestId,
      });
      if (admitted) {
        const exportOptions = resumeExportOptions({
          browserSlot: input.browserSlot,
          refreshReview: input.fingerprint,
          resumes: f.review.sources.map(({ identity }) => identity.hash),
          formats: ['html'],
        });
        await f.store.put({
          id: `jobs-resume-request:${refreshExportId}`,
          version: 1,
          signature: JSON.stringify({
            ...exportOptions,
            standalonePreparation: requestId,
          }),
          requestId: refreshExportId,
          state: 'running',
          total: null,
          results: [],
          code: null,
        });
      }
      const service = createVacancyService({ store: f.store, ...options });
      const later = [];
      const audit = cvAliasAuditFor({
        config: {
          browserSlot: input.browserSlot,
          everyMs: 25,
          prepareAliases: true,
        },
        getService: () => service,
        later,
        allowed: () => true,
      });
      t.after(async () => {
        await audit.stop();
        await service.stop();
      });
      const readStatus = () =>
        service['cv-prepare-status']({
          browserSlot: input.browserSlot,
          requestId,
        });
      assert.deepEqual((await readStatus()).preparation.refreshExport, {
        state: 'interrupted',
      });
      later[0]();
      const readRecord = () => f.store.get(`jobs-cv-prepare:${requestId}`);
      for (let attempt = 0; attempt < 30; attempt++) {
        if ((await readRecord()).refreshExport) {
          break;
        }
        await delay(25);
      }
      assert.deepEqual((await readRecord()).refreshExport, {
        state: admitted ? 'interrupted' : 'started',
      });
      const exported = await service['resume-export-drain']({
        requestId: refreshExportId,
      });
      assert.equal(f.calls.prepared, 0);
      if (admitted) {
        assert.equal(exported.state, 'interrupted');
        assert.equal(exported.code, 'jobs-export-interrupted');
        assert.equal(reads(), 0);
        assert.equal(
          (await service['technology-review-stored'](input)).review.fingerprint,
          input.fingerprint
        );
        return;
      }
      assert.equal(exported.state, 'completed');
      assert.equal(exported.reviewRefresh.state, 'rebuilt');
      assert.equal(reads(), 1);
      assert.equal(
        (await service['technology-review-stored'](input)).review.fingerprint,
        exported.reviewRefresh.fingerprint
      );
    }
  );
}

test(
  'an independent standalone editor and its refreshed pair leave Jobs browsing available',
  { timeout: 5000 },
  async (t) => {
    const reading = gate();
    const finishSearch = gate();
    const exporting = gate();
    const finishExport = gate();
    const { f, input, ownerSave, options } = await standaloneSaveRefreshFixture(
      t,
      {
        openEditor: async (fixture, { run }) => {
          const session = await fixture.cvPrepare.attach();
          try {
            await run(session);
          } finally {
            await session.detach();
          }
        },
        beforeExport: async ({ dedicated }) => {
          assert.equal(dedicated, true);
          exporting.resolve();
          await finishExport.promise;
        },
      }
    );
    const original = 'https://hh.ru/search/vacancy?text=original';
    const later = 'https://hh.ru/search/vacancy?text=later';
    const readSearch = async (url) => {
      if (new URL(url).searchParams.get('text') === 'original') {
        reading.resolve();
        await finishSearch.promise;
      }
      return searchFixture(url);
    };
    const service = createVacancyService({
      store: f.store,
      ...options,
      readSearch,
    });
    t.after(async () => {
      finishSearch.resolve();
      finishExport.resolve();
      await service.stop();
    });
    const firstSearch = service.search({ url: original });
    await Promise.race([reading.promise, firstSearch]);
    const arm = { ...input, openEditor: true };
    const prepared = await service['cv-prepare'](arm);
    assert.equal(prepared.preparation.state, 'awaiting-save');
    ownerSave.resolve();
    const saved = await service['cv-prepare-drain'](arm);
    assert.equal(saved.preparation.refreshExport.state, 'started');
    await exporting.promise;
    finishSearch.resolve();
    await firstSearch;
    await service.search({ url: later });
    await assert.rejects(
      service['technology-review-save']({
        browserSlot: input.browserSlot,
        fingerprint: input.fingerprint,
        selected: f.review.selected,
      }),
      { code: 'jobs-busy' }
    );
    finishExport.resolve();
    const job = await service['resume-export-drain']({
      requestId: input.refreshExportId,
    });
    assert.equal(job.reviewRefresh.state, 'rebuilt');
  }
);

for (const mode of [
  'prepare',
  'recover',
  'recover-with-new-evidence',
  'recover-owner-with-new-evidence',
]) {
  const recover = mode !== 'prepare';
  const stale = mode.endsWith('-with-new-evidence');
  const manual = mode.startsWith('recover-owner');
  test(
    `the owning server can ${mode} one opted-in alias, then rebuild an unselected review after Save`,
    { timeout: 5000 },
    async (t) => {
      const { f, input, ownerSave, options, reads } =
        await standaloneSaveRefreshFixture(t, {
          openEditor: async (fixture, { run, observeExisting }) => {
            assert.equal(Boolean(observeExisting), recover);
            try {
              await run({});
            } finally {
              fixture.calls.detached++;
            }
          },
          beforeExport: ({ dedicated }) => assert.equal(dedicated, true),
        });
      const requestId = manual
        ? input.requestId
        : `cv-alias-${input.fingerprint}`;
      if (recover) {
        await f.store.put({
          ...input,
          id: `jobs-cv-prepare:${requestId}`,
          version: 1,
          requestId,
          refreshExportId: manual
            ? input.refreshExportId
            : `cv-alias-export-${input.fingerprint}`,
          openEditor: true,
          state: 'awaiting-save',
          code: null,
          hash: f.review.sources.find(({ cv }) => cv.language === 'en').identity
            .hash,
          language: 'en',
          providerSaved: false,
          startedAt: savedAt,
          updatedAt: savedAt,
        });
        await f.store.put({
          id: `jobs-cv-prepare-latest:${input.browserSlot}`,
          requestId,
        });
        f.prepare(({ observeExisting, withPrepared }) => {
          assert.equal(observeExisting, true);
          return withPrepared({ raw: { kind: 'about' } });
        });
      }
      if (stale) {
        const vacancy = f.rows.find(({ id }) =>
          id.startsWith('assignment-vacancy:')
        );
        await f.store.put({
          ...vacancy,
          skills: [...vacancy.skills, 'POSTGRES'],
        });
      }
      const server = await startServer({
        port: 0,
        tls: false,
        store: f.store,
        storeDir: f.artifactRoot,
        enableHandlers: false,
        enableSync: false,
        telegramAccount: false,
        log: null,
        automations: { scheduler: false },
        vacancies: {
          ...options,
          cvAliasAudit: {
            browserSlot: 'jobs',
            everyMs: 25,
            prepareAliases: true,
          },
        },
      });
      const browserSlot = input.browserSlot;
      const settings = { headers: { accept: LINO_TEXT } };
      const status = async (operation, query = {}) => {
        const url = `http://127.0.0.1:${server.port}/api/vacancies/${operation}?${new URLSearchParams({ browserSlot, ...query })}`;
        const reply = await fetch(url, settings);
        assert.equal(reply.status, 200);
        return decodeWire(
          await reply.arrayBuffer(),
          reply.headers.get('content-type')
        );
      };
      const waitFor = async (read, expected) => {
        for (let attempt = 0; attempt < 60; attempt++) {
          const actual = await read();
          if (expected(actual)) {
            return actual;
          }
          await delay(25);
        }
        assert.fail('Timed out waiting for standalone alias maintenance');
      };
      try {
        const armed = await waitFor(
          () => status('cv-prepare-status'),
          ({ preparation }) => preparation?.state === 'awaiting-save'
        );
        assert.equal(armed.preparation.changeId, 'en:about');
        assert.equal(armed.preparation.openEditor, true);
        assert.equal(Boolean(armed.preparation.observeExisting), recover);
        if (recover) {
          assert.notEqual(armed.preparation.requestId, requestId);
          const earlier = await status('cv-prepare-status', { requestId });
          assert.equal(earlier.preparation.state, 'interrupted');
          assert.equal(earlier.preparation.providerSaved, false);
          assert.equal(
            earlier.preparation.refreshExportId,
            armed.preparation.refreshExportId
          );
        }
        if (stale) {
          assert.equal(
            (
              await status('technology-review-evidence', {
                fingerprint: input.fingerprint,
              })
            ).state,
            'stale'
          );
        }
        assert.equal(
          (await status('capabilities')).cvPreparationMaintenanceSlot,
          browserSlot
        );
        assert.equal(reads(), 0);
        ownerSave.resolve();
        const { review } = await waitFor(
          () => status('technology-review-stored'),
          ({ review }) => review.status === 'draft'
        );
        assert.deepEqual(review.selected, []);
        if (stale) {
          assert.ok(
            review.observed.some(({ spelling }) => spelling === 'POSTGRES')
          );
        }
        assert.equal(
          review.sources.find(({ cv }) => cv.language === 'en').cv.about,
          'Owner retained their revised biography.'
        );
        await delay(75);
        assert.equal(
          (await status('cv-prepare-status')).preparation.requestId,
          armed.preparation.requestId
        );
        assert.equal(reads(), 1);
        assert.equal(f.calls.detached, 1);
      } finally {
        ownerSave.resolve();
        await server.close();
      }
    }
  );
}

test(
  'the standalone CV command waits for the refreshed pair before exiting',
  { timeout: 5000 },
  async (t) => {
    const { f, input, ownerSave, options, reads } =
      await standaloneSaveRefreshFixture(t);
    const cli = createVacancyCommands({
      openStore: async () => ({ ...f.store, close: async () => {} }),
      ...options,
    });
    const output = [];
    const code = await cli['vacancies-cv-prepare'](
      {
        'request-id': input.requestId,
        fingerprint: input.fingerprint,
        'change-id': input.changeId,
        'browser-slot': input.browserSlot,
        'observe-save': true,
        'refresh-export-id': input.refreshExportId,
      },
      (wire) => {
        const receipt = decodeWire(wire, LINO_TEXT);
        output.push(receipt);
        if (receipt.preparation.state === 'awaiting-save') {
          assert.equal(reads(), 0);
          ownerSave.resolve();
        }
      }
    );
    assert.equal(code, 0);
    assert.deepEqual(
      output.map(({ preparation }) => preparation.state),
      ['awaiting-save', 'saved']
    );
    assert.equal(output[1].exportJob.requestId, input.refreshExportId);
    assert.equal(output[1].exportJob.reviewRefresh.state, 'rebuilt');
    assert.equal(reads(), 1);
  }
);

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `standalone preparation carries the exact post-Save refresh in ${type}`,
    { timeout: 5000 },
    async (t) => {
      const { f, input, ownerSave, options, reads } =
        await standaloneSaveRefreshFixture(t);
      await withRoutes(
        async (base) => {
          const refusal = await wirePost(
            base,
            'cv-prepare',
            { ...input, observeSave: false },
            type
          );
          assert.equal(refusal.status, 400);
          assert.equal(f.calls.attached, 0);
          const armed = await wirePost(base, 'cv-prepare', input, type);
          assert.equal(armed.status, 200);
          assert.equal(armed.value.preparation.state, 'awaiting-save');
          assert.equal(reads(), 0);
          ownerSave.resolve();
          const status = async (operation, query) => {
            const response = await fetch(
              `${base}/api/vacancies/${operation}?${new URLSearchParams(query)}`,
              { headers: { accept: type } }
            );
            assert.equal(response.status, 200);
            return decodeWire(await response.arrayBuffer(), type);
          };
          let receipt;
          for (let attempt = 0; attempt < 50; attempt++) {
            receipt = await status('cv-prepare-status', {
              browserSlot: input.browserSlot,
              requestId: input.requestId,
            });
            if (receipt.preparation.refreshExport?.state === 'started') {
              break;
            }
            await delay(20);
          }
          assert.equal(receipt.preparation.providerSaved, true);
          assert.equal(receipt.preparation.refreshExport.state, 'started');
          let exportJob;
          for (let attempt = 0; attempt < 50; attempt++) {
            exportJob = await status('resume-export-status', {
              requestId: input.refreshExportId,
            });
            if (exportJob.state !== 'running') {
              break;
            }
            await delay(20);
          }
          assert.equal(exportJob.reviewRefresh.state, 'rebuilt');
          assert.equal(reads(), 1);
        },
        { store: f.store, service: options }
      );
    }
  );
}

for (const [type, inBatch] of [
  [LINO_TEXT, false],
  [LINO_BINARY, false],
  [LINO_TEXT, true],
  [LINO_BINARY, true],
]) {
  test(
    `a saved bilingual change can refresh its exact pair in ${inBatch ? 'a paused batch' : 'an active application'} via ${type}`,
    { timeout: 8000 },
    async (t) => {
      const f = await cvPrepareFixture({ sourceCv: bilingualApplicationCv });
      t.after(f.close);
      const [ru, en] = f.review.sources;
      const application = applicationFixture({
        store: f.store,
        application: { artifactRoot: f.artifactRoot },
        vacancy: () => technologyVacancies()[0],
      });
      t.after(() => application.close());
      let reads = 0;
      const loginPhase = gate();
      const loginFinished = gate();
      application.serviceOptions.artifactRoot = f.artifactRoot;
      application.serviceOptions.readResumeExports = async (
        options,
        progress
      ) => {
        reads++;
        assert.equal(options.dedicated, true);
        assert.deepEqual(options.resumes, [ru.identity.hash, en.identity.hash]);
        await progress({ waitingForLogin: true });
        loginPhase.resolve();
        const signal = options.signal;
        signal.addEventListener('abort', loginFinished.resolve, { once: true });
        try {
          await loginFinished.promise;
        } finally {
          signal.removeEventListener('abort', loginFinished.resolve);
        }
        options.signal.throwIfAborted();
        await progress({ total: 2 });
        for (const { identity, cv } of f.review.sources) {
          await progress({
            result: await saveFreshReviewExport(f, identity.hash, cv),
          });
        }
      };
      await withApplicationRouteFixture(
        application,
        type,
        async (api, base) => {
          const applicationOptions = {
            ...applicationInput,
            applicationSearchUrl: `https://hh.ru/search/vacancy?resume=${en.identity.hash}`,
          };
          let batch;
          if (inBatch) {
            const { enter } = application.state.page;
            Object.assign(application.state.page, {
              enter: null,
              submit: { ...enter, qa: 'vacancy-response-submit-popup' },
              scope: true,
            });
            batch = await api.vacancyApplicationBatchStart({
              ...applicationOptions,
              urls: [applicationOptions.url],
              confirm: true,
              confirmations: ['send'],
              supervised: true,
            });
            for (
              let attempt = 0;
              !batch.application && attempt < 80;
              attempt++
            ) {
              await delay(20);
              batch = await api.vacancyApplicationBatchStatus({});
            }
          }
          const opened = inBatch
            ? batch.application
            : await api.vacancyApplicationOpen(applicationOptions);
          assert(opened.active);
          await recordSave(f, en);
          const applicationPreparation = 'verified-cv-save';
          await f.store.put({
            id: `jobs-cv-prepare:${applicationPreparation}`,
            ...f.input,
            requestId: applicationPreparation,
            state: 'saved',
            version: 1,
            reviewKind: 'application-bilingual',
            applicationUrl: opened.url,
            applicationRequestId: opened.requestId,
            observeSave: true,
            openEditor: true,
            providerSaved: true,
            hash: en.identity.hash,
            language: en.identity.language,
            code: null,
            startedAt: savedAt,
            updatedAt: savedAt,
            ownerSave: {
              savedAt,
              proposalRetained: true,
              exports: [{ hash: en.identity.hash, sha256: en.identity.sha256 }],
            },
          });
          const input = {
            requestId: 'paired-rebuild',
            resumes: [ru.identity.hash, en.identity.hash],
            refreshReview: f.review.fingerprint,
            applicationPreparation,
          };
          const missing = await wirePost(
            base,
            'resume-export',
            {
              ...input,
              requestId: 'missing-save',
              applicationPreparation: 'unrelated',
            },
            type
          );
          assert.equal(missing.value.code, 'jobs-export-conflict');
          assert.equal(reads, 0);
          if (inBatch) {
            const running = await wirePost(base, 'resume-export', input, type);
            assert.equal(running.status, 409);
            assert.equal(running.value.code, 'jobs-busy');
            assert.equal(reads, 0);
            batch = await api.vacancyApplicationBatchMode({
              requestId: opened.requestId,
              browserSlot: opened.browserSlot,
              revision: batch.batch.revision,
              paused: true,
            });
            assert.equal(batch.batch.paused, true);
          }
          let job = await wirePost(base, 'resume-export', input, type);
          assert.equal(job.status, 200);
          await loginPhase.promise;
          const reopened = createVacancyService(application.serviceOptions);
          t.after(() => reopened.stop());
          const resumeCvPrompt = applicationCvControl(reopened);
          try {
            await verifyForeignExportRefusals(
              resumeCvPrompt,
              input.requestId,
              opened
            );
            assert.equal(
              (
                await resumeCvPrompt(
                  `cv-export-status ${input.requestId}`,
                  opened
                )
              ).state,
              'interrupted'
            );
            const waiting = await wirePost(base, 'resume-export', input, type);
            assert.equal(waiting.value.state, 'running');
            assert.equal(waiting.value.waitingForLogin, true);
            if (inBatch) {
              await assert.rejects(
                api.vacancyApplicationBatchMode({
                  requestId: opened.requestId,
                  browserSlot: opened.browserSlot,
                  revision: batch.batch.revision,
                  paused: false,
                }),
                /jobs-busy/u
              );
            }
          } finally {
            loginFinished.resolve();
          }
          for (
            let attempt = 0;
            attempt < 50 && job.value.state === 'running';
            attempt++
          ) {
            await delay(20);
            job = await wirePost(base, 'resume-export', input, type);
          }
          assert.equal(job.value.state, 'completed');
          assert.deepEqual(
            await resumeCvPrompt(`cv-export-status ${input.requestId}`, opened),
            job.value
          );
          assert.deepEqual(
            await resumeCvPrompt(`cv-export-stop ${input.requestId}`, opened),
            job.value
          );
          assert.equal(reads, 1);
          assert.equal(job.value.waitingForLogin, undefined);
          assert.equal(job.value.reviewRefresh.state, 'rebuilt');
          assert.equal(
            job.value.reviewRefresh.applicationRequestId,
            opened.requestId
          );
          const fingerprint = job.value.reviewRefresh.fingerprint;
          const checkEvidence = async (fingerprint, browserSlot = 'jobs') =>
            (
              await api.vacancyCvTechnologyReviewEvidence({
                browserSlot,
                fingerprint,
              })
            ).state;
          assert.equal(await checkEvidence(fingerprint), 'current');
          await assert.rejects(
            resumeCvPrompt(`cv-evidence other-export ${fingerprint}`, opened),
            { code: 'jobs-export-conflict' }
          );
          assert.equal(
            await checkEvidence(fingerprint, 'another-slot'),
            'superseded'
          );
          const selected = ['ru:about'];
          const originalScope = {
            fingerprint,
            selected,
            applicationExport: job.value.requestId,
          };

          for (const invalid of [
            { ...originalScope, applicationExport: 'other-export' },
            { ...originalScope, fingerprint: f.review.fingerprint },
          ]) {
            const refusal = await wirePost(
              base,
              'technology-review-save',
              invalid,
              type
            );
            assert.equal(refusal.status, 409);
          }
          const archive = f.rows.find(({ url }) => url?.endsWith('/124'));
          assert(archive);
          await f.store.put({
            ...archive,
            skills: [...archive.skills, 'Git'],
          });
          assert.equal(await checkEvidence(fingerprint), 'stale');
          assert.deepEqual(
            await resumeCvPrompt(
              `cv-evidence ${job.value.requestId} ${fingerprint}`,
              opened
            ),
            { fingerprint, state: 'stale' }
          );
          const stale = await wirePost(
            base,
            'technology-review-save',
            originalScope,
            type
          );
          assert.equal(stale.status, 409);
          assert.equal(stale.value.code, 'jobs-technology-conflict');
          const unchanged = await api.vacancyCvTechnologyReviewStored({
            browserSlot: 'jobs',
          });
          assert.equal(unchanged.review.fingerprint, fingerprint);
          assert.equal(unchanged.review.status, 'draft');
          assert.equal(reads, 1);
          await assert.rejects(
            resumeCvPrompt(`cv-replan ${job.value.requestId}`, {
              ...opened,
              requestId: 'other-application',
            }),
            { code: 'jobs-export-conflict' }
          );
          const replan = await api.vacancyCvTechnologyReviewReplan({
            browserSlot: 'jobs',
            applicationExport: job.value.requestId,
          });
          assert.equal(replan.review.status, 'draft');
          assert.notEqual(replan.review.fingerprint, fingerprint);
          assert.equal(await checkEvidence(fingerprint), 'superseded');
          assert.equal(
            await checkEvidence(replan.review.fingerprint),
            'current'
          );
          assert.deepEqual(
            await resumeCvPrompt(
              `cv-evidence ${job.value.requestId} ${replan.review.fingerprint}`,
              opened
            ),
            { fingerprint: replan.review.fingerprint, state: 'current' }
          );
          assert.deepEqual(replan.review.selected, []);
          assert.deepEqual(replan.review.sources, unchanged.review.sources);
          assert(
            replan.review.observed.some(({ spelling }) => spelling === 'Git')
          );
          assert.deepEqual(
            await resumeCvPrompt(`cv-replan ${job.value.requestId}`, opened),
            replan
          );
          await assert.rejects(
            resumeCvPrompt(
              `cv-approve ${job.value.requestId} ru:about`,
              opened
            ),
            { code: 'jobs-technology-conflict' }
          );
          const scope = {
            ...originalScope,
            fingerprint: replan.review.fingerprint,
          };
          const approved = await wirePost(
            base,
            'technology-review-save',
            scope,
            type
          );
          assert.equal(approved.status, 200);
          assert.equal(
            approved.value.review.previousFingerprint,
            scope.fingerprint
          );
          assert.deepEqual(
            await resumeCvPrompt(
              `cv-approve ${job.value.requestId} ru:about ${scope.fingerprint}`,
              opened
            ),
            approved.value
          );
          assert.deepEqual(approved.value.review.selected, selected);
          const replay = await wirePost(
            base,
            'technology-review-save',
            scope,
            type
          );
          assert.deepEqual(replay, approved);
          const replacedSelection = await wirePost(
            base,
            'technology-review-save',
            { ...scope, selected: ['en:about'] },
            type
          );
          assert.equal(replacedSelection.status, 409);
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
          if (inBatch) {
            const stillPaused = await api.vacancyApplicationBatchStatus({});
            assert.equal(stillPaused.batch.paused, true);
            assert.equal(stillPaused.application.requestId, opened.requestId);
            assert.equal(stillPaused.application.url, opened.url);
            await api.vacancyApplicationBatchStop({
              requestId: stillPaused.batch.requestId,
              browserSlot: opened.browserSlot,
            });
          }
          const current = await api.vacancyApplicationStatus({
            url: opened.url,
            requestId: opened.requestId,
            browserSlot: opened.browserSlot,
          });
          if (current.active) {
            await api.vacancyApplicationClose({
              url: current.url,
              requestId: current.requestId,
              browserSlot: current.browserSlot,
              revision: current.revision,
            });
          }
          const withoutOwner = await wirePost(
            base,
            'technology-review-save',
            {
              fingerprint: approved.value.review.fingerprint,
              selected: ['en:about'],
            },
            type
          );
          assert.equal(withoutOwner.status, 409);
          assert.equal(withoutOwner.value.code, 'jobs-technology-conflict');
          assert.deepEqual(
            await api.vacancyCvTechnologyReviewStored({ browserSlot: 'jobs' }),
            approved.value
          );
        }
      );
      assert.equal(reads, 1);
      assert.equal(application.state.entered, 0);
      assert.equal(application.state.submitted, 0);
    }
  );
}

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `a paired export rebuilds the exact stale review in ${type}`,
    { timeout: 5000 },
    async (t) => {
      const f = await cvPrepareFixture();
      t.after(() => f.close());
      const [ru, en] = f.review.sources;
      await recordSave(f, en);
      let reads = 0;
      const about = `${en.cv.about}\nThe owner's latest biography.`;
      const readResumeExports = async ({ resumes }, progress) => {
        reads++;
        assert.deepEqual(resumes, [ru.identity.hash, en.identity.hash]);
        await progress({ total: 2 });
        for (const source of [ru, en]) {
          const cv = source === en ? { ...en.cv, about } : source.cv;
          await progress({
            result: await saveFreshReviewExport(f, source.identity.hash, cv),
          });
        }
      };
      const service = { artifactRoot: f.artifactRoot, readResumeExports };
      const requestId = randomUUID();
      const input = {
        requestId,
        browserSlot: 'jobs',
        resumes: [ru.identity.hash, en.identity.hash],
        formats: ['html'],
        refreshReview: f.review.fingerprint,
      };
      await withRoutes(
        async (base) => {
          const admission = await wirePost(base, 'resume-export', input, type);
          assert.equal(admission.status, 200);
          const status = () => wirePost(base, 'resume-export', input, type);
          let job = admission;
          for (
            let attempt = 0;
            attempt < 50 && job.value.state === 'running';
            attempt++
          ) {
            await delay(20);
            job = await status();
          }
          assert.equal(job.value.state, 'completed');
        },
        { store: f.store, service }
      );
      const reopened = createVacancyService({ store: f.store, ...service });
      t.after(() => reopened.stop());
      const job = await reopened['resume-export-status']({ requestId });
      assert.equal(job.state, 'completed');
      const { review } = await reopened['technology-review-stored'](input);
      assert.deepEqual(job.reviewRefresh, {
        state: 'rebuilt',
        fingerprint: review.fingerprint,
      });
      assert.equal(review.status, 'draft');
      assert.deepEqual(review.selected, []);
      assert.notEqual(review.fingerprint, f.review.fingerprint);
      assert.equal(
        review.sources.find(({ cv }) => cv.language === 'en').cv.about,
        about
      );
      assert.deepEqual(await reopened['resume-export'](input), job);
      assert.equal(reads, 1);
    }
  );
}

test(
  'a paired replan preflights the existing selection and reports a stale readback separately',
  { timeout: 5000 },
  async (t) => {
    const f = await cvPrepareFixture();
    t.after(() => f.close());
    const [ru, en] = f.review.sources;
    await recordSave(f, en);
    let reads = 0;
    const readResumeExports = async ({ resumes }, progress) => {
      reads++;
      assert.deepEqual(resumes, [en.identity.hash, ru.identity.hash]);
      await progress({ total: 2 });
      for (const { identity } of [en, ru]) {
        await progress({
          result: await f.store.get(
            `jobs-resume-artifact:${identity.exportId}:${identity.hash}`
          ),
        });
      }
    };
    const config = { artifactRoot: f.artifactRoot, readResumeExports };
    const svc = createVacancyService({ store: f.store, ...config });
    t.after(() => svc.stop());
    await assert.rejects(
      svc['resume-export']({
        requestId: randomUUID(),
        resumes: [en.identity.hash, 'unrelated'],
        refreshReview: f.review.fingerprint,
      }),
      { code: 'jobs-technology-conflict' }
    );
    assert.equal(reads, 0);
    const cli = createVacancyCommands({
      openStore: async () => ({ ...f.store, close: async () => {} }),
      ...config,
    });
    let receipt;
    const code = await cli['vacancies-resume-export'](
      {
        resumes: `${en.identity.hash},${ru.identity.hash}`,
        formats: 'html',
        'refresh-review': f.review.fingerprint,
      },
      (wire) => {
        receipt = decodeWire(wire, LINO_TEXT);
      }
    );
    assert.equal(code, 1);
    assert.equal(reads, 1);
    assert.equal(receipt.state, 'completed');
    assert.equal(receipt.results.length, 2);
    assert.deepEqual(receipt.reviewRefresh, {
      state: 'failed',
      code: 'jobs-technology-cv-refresh',
    });
    assert.deepEqual(await svc['technology-review-stored'](f.input), {
      review: f.review,
      refreshAfter: savedAt,
    });
  }
);

test(
  'a confirmed CV Save requires two new exports before reviewing or preparing another alias change',
  { timeout: 5000 },
  async (t) => {
    const f = await cvPrepareFixture();
    t.after(() => f.close());
    const [ru, en] = f.review.sources;
    const revision = f.review.catalog.revision;
    await recordSave(f, en);
    const stored = await f.service['technology-review-stored'](f.input);
    assert.deepEqual(stored, { review: f.review, refreshAfter: savedAt });
    const api = createVacancyApi({
      get: async () => null,
      local: async () => f.store,
    });
    assert.deepEqual(
      await api.vacancyCvTechnologyReviewStored(f.input),
      stored
    );
    await assert.rejects(
      f.service['technology-review-save']({
        ...f.input,
        selected: ['ru:about'],
      }),
      { code: 'jobs-technology-cv-refresh' }
    );
    const { preparation } = await f.service['cv-prepare']({
      ...f.input,
      changeId: 'ru:about',
    });
    assert.equal(preparation.code, 'jobs-technology-cv-refresh');
    assert.equal(f.calls.attached, 0);
    await assert.rejects(
      f.service['technology-review']({
        ...f.input,
        exports: [ru.identity, en.identity],
        revision,
      }),
      { code: 'jobs-technology-cv-refresh' }
    );
    const about = `The owner revised the introduction.\n\n${en.cv.about}`;
    const freshEn = await saveFreshReviewExport(f, en.identity.hash, {
      ...en.cv,
      about,
    });
    await assert.rejects(
      f.service['technology-review']({
        ...f.input,
        exports: [ru.identity, freshEn],
        revision,
      }),
      { code: 'jobs-technology-cv-refresh' }
    );
    const freshRu = await saveFreshReviewExport(f, ru.identity.hash, ru.cv);
    const { review } = await f.service['technology-review']({
      ...f.input,
      exports: [freshRu, freshEn],
      revision,
    });
    assert.notEqual(review.fingerprint, f.review.fingerprint);
    assert.equal(
      review.sources.find(({ cv }) => cv.language === 'en').cv.about,
      about
    );
    assert.equal(f.calls.attached, 0);
  }
);

test(
  'a Save for another résumé or slot keeps the bilingual review usable',
  { timeout: 5000 },
  async (t) => {
    const f = await cvPrepareFixture();
    t.after(() => f.close());
    const source = f.review.sources[0];
    await recordSave(f, source, 'other');
    await recordSave(f, {
      ...source,
      identity: { ...source.identity, hash: 'unrelated' },
    });
    const result = await f.service['cv-prepare'](f.input);
    assert.equal(result.preparation.state, 'prepared');
    assert.equal(f.calls.attached, 1);
  }
);

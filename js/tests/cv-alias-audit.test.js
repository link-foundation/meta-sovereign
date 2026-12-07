import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { randomUUID } from 'node:crypto';
import { startServer } from '../src/server/index.js';
import { encodeWire, LINO_TEXT } from '../src/transport/lino.js';
import { cvAliasAuditFor } from '../src/jobs/cv-alias-audit.js';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { cvWorkplaceFieldsFixture } from '../../experiments/issue-56/cv-workplace-fields-fixture.mjs';

const startAuditHost = (fixture, cvAliasAudit) =>
  startServer({
    port: 0,
    tls: false,
    store: fixture.store,
    storeDir: fixture.artifactRoot,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: {
      ...fixture.routeOptions.service,
      cvAliasAudit,
      readResumeExports: () => assert.fail('Unexpected provider export'),
    },
  });

const reviewId = 'jobs-cv-technology-review:jobs';

for (const [label, overrides] of [
  ['different review', { fingerprint: 'b'.repeat(64) }],
  ['unselected change', { changeId: 'ru:about' }],
  ['admitted export', { refreshExport: { state: 'started' } }],
]) {
  test(`maintenance skips the latest ${label} and finds a scheduled Save`, async () => {
    const later = [];
    const fingerprint = 'a'.repeat(64);
    const requestId = `cv-alias-${fingerprint}`;
    const scheduled = {
      requestId,
      fingerprint,
      changeId: 'en:about',
      refreshExportId: `cv-alias-export-${fingerprint}`,
      refreshExport: { state: 'interrupted' },
    };
    const recovered = Promise.withResolvers();
    const attempts = [];
    const audit = cvAliasAuditFor({
      config: { browserSlot: 'jobs', everyMs: 1000, prepareAliases: true },
      getService: () => ({
        'technology-review-stored': () => ({
          review: { fingerprint, status: 'reviewed', selected: ['en:about'] },
          refreshAfter: '2026-01-01T00:00:00Z',
        }),
        'cv-prepare-status': (input) => ({
          preparation: input.requestId
            ? scheduled
            : { ...scheduled, requestId: 'owner-cv', ...overrides },
        }),
        resumeCvAliasRefresh: (identity) => {
          attempts.push(identity);
          if (identity.requestId === requestId) {
            recovered.resolve();
          }
          return true;
        },
      }),
      allowed: () => true,
      later,
    });
    try {
      later[0]();
      await Promise.race([recovered.promise, delay(250)]);
      assert.deepEqual(attempts, [
        { browserSlot: 'jobs', requestId, fingerprint },
      ]);
    } finally {
      await audit.stop();
    }
  });
}

const addSpelling = async (fixture) => {
  const vacancy = fixture.rows.find(({ id }) =>
    id.startsWith('assignment-vacancy:')
  );
  await fixture.store.put({
    ...vacancy,
    skills: [...vacancy.skills, 'POSTGRES'],
  });
};

const waitForReplan = async (fixture) => {
  for (let attempt = 0; attempt < 40; attempt++) {
    const { review } = await fixture.store.get(reviewId);
    if (review.replannedFrom) {
      return review;
    }
    await delay(25);
  }
  assert.fail('The server did not rebuild the stale review');
};

const startFixture = async (t, options) => {
  const fixture = await cvPrepareFixture();
  const server = await startAuditHost(fixture, options).catch(async (error) => {
    await fixture.close();
    throw error;
  });
  t.after(async () => {
    await server.close().finally(() => fixture.close());
  });
  return { fixture, server };
};

test(
  'an opt-in server audits new vacancy evidence and retains the exact private CV pair',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f } = await startFixture(t, {
      browserSlot: 'jobs',
      everyMs: 25,
    });
    assert.equal(
      (await f.store.get(reviewId)).review.fingerprint,
      f.review.fingerprint
    );
    await addSpelling(f);
    const review = await waitForReplan(f);
    assert.equal(review.replannedFrom, f.review.fingerprint);
    assert.equal(review.status, 'draft');
    assert.deepEqual(review.selected, []);
    assert.deepEqual(review.sources, f.review.sources);
    const rebuiltFingerprint = review.fingerprint;
    await delay(75);
    assert.equal(
      (await f.store.get(reviewId)).review.fingerprint,
      rebuiltFingerprint
    );
    assert.deepEqual(f.calls, { attached: 0, detached: 0, prepared: 0 });
  }
);

test(
  'the server leaves standalone alias audits inactive without an enabled slot',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f } = await startFixture(t, null);
    await addSpelling(f);
    await delay(100);
    assert.deepEqual((await f.store.get(reviewId)).review, f.review);
    assert.deepEqual(f.calls, { attached: 0, detached: 0, prepared: 0 });
  }
);

test('maintenance admits one explicitly selected standalone About change per exact review', async () => {
  const later = [];
  const requested = Promise.withResolvers();
  const admissions = [];
  const fingerprint = 'a'.repeat(64);
  const audit = cvAliasAuditFor({
    config: { browserSlot: 'jobs', everyMs: 25, prepareAliases: true },
    getService: () => ({
      'technology-review-stored': () => ({
        review: {
          fingerprint,
          status: 'reviewed',
          selected: ['ru:about', 'en:about'],
        },
      }),
      'technology-review-evidence': () => ({ state: 'current' }),
      'cv-prepare-status': (input) => ({
        preparation:
          admissions.find((row) => row.requestId === input.requestId) ?? null,
      }),
      'cv-prepare': (input) => {
        admissions.push({ ...input, state: 'awaiting-save' });
        requested.resolve(input);
      },
    }),
    allowed: () => true,
    later,
  });
  try {
    later[0]();
    const admission = await Promise.race([requested.promise, delay(250, null)]);
    assert.deepEqual(admission, {
      browserSlot: 'jobs',
      fingerprint,
      changeId: 'en:about',
      requestId: `cv-alias-${fingerprint}`,
      refreshExportId: `cv-alias-export-${fingerprint}`,
      openEditor: true,
      observeSave: true,
    });
    await delay(75);
    assert.equal(admissions.length, 1);
  } finally {
    await audit.stop();
  }
});

test('maintenance observes its own interrupted standalone editor once without preparing again', async () => {
  const later = [];
  const observed = Promise.withResolvers();
  const secondRead = Promise.withResolvers();
  const fingerprint = 'b'.repeat(64);
  const earlier = {
    browserSlot: 'jobs',
    fingerprint,
    changeId: 'en:about',
    requestId: `cv-alias-${fingerprint}`,
    refreshExportId: `cv-alias-export-${fingerprint}`,
    openEditor: true,
    observeSave: true,
    state: 'interrupted',
    providerSaved: false,
  };
  const admissions = [];
  const audit = cvAliasAuditFor({
    config: { browserSlot: 'jobs', everyMs: 25, prepareAliases: true },
    getService: () => ({
      'technology-review-stored': () => ({
        review: { fingerprint, status: 'reviewed', selected: ['en:about'] },
      }),
      'technology-review-evidence': () => ({ state: 'current' }),
      'cv-prepare-status': ({ requestId }) => {
        const latest = admissions.at(-1);
        if (!requestId && latest) {
          secondRead.resolve();
        }
        const preparation = requestId
          ? [earlier, ...admissions].find((row) => row.requestId === requestId)
          : (latest ?? earlier);
        return { preparation: preparation ?? null };
      },
      'cv-prepare': (input) => {
        admissions.push({ ...input, state: 'interrupted' });
        observed.resolve(input);
      },
    }),
    allowed: () => true,
    later,
  });
  try {
    later[0]();
    assert.deepEqual(await Promise.race([observed.promise, delay(250, null)]), {
      browserSlot: 'jobs',
      fingerprint,
      changeId: 'en:about',
      requestId: `cv-alias-observe-${fingerprint}`,
      refreshExportId: earlier.refreshExportId,
      openEditor: true,
      observeSave: true,
      observeExisting: true,
    });
    assert.equal(
      await Promise.race([secondRead.promise, delay(250, 'no second read')]),
      undefined
    );
  } finally {
    await audit.stop();
  }
  assert.equal(admissions.length, 1);
});

test('maintenance prepares a selected workplace and uses its durable native identity on restart', async () => {
  const fingerprint = 'a'.repeat(64);
  const changeId = 'en:jobs.1.description';
  const requestId = `cv-alias-${fingerprint}`;
  const refreshExportId = `cv-alias-export-${fingerprint}`;
  const options = { browserSlot: 'jobs', everyMs: 1000, prepareAliases: true };
  const base = { browserSlot: 'jobs', fingerprint, changeId, refreshExportId };
  const editor = { openEditor: true, observeSave: true };
  for (const [latest, expected] of [
    [null, { ...base, ...editor, requestId }],
    [{ ...base, ...editor, requestId, state: 'interrupted' }, null],
    [
      {
        ...base,
        ...editor,
        requestId,
        state: 'interrupted',
        resolvedRecordId: '123',
      },
      {
        ...base,
        ...editor,
        requestId: `cv-alias-observe-${fingerprint}`,
        recordId: '123',
        observeExisting: true,
      },
    ],
  ]) {
    const later = [];
    const admissions = [];
    const audit = cvAliasAuditFor({
      config: options,
      getService: () => ({
        'technology-review-stored': () => ({
          review: { fingerprint, status: 'reviewed', selected: [changeId] },
        }),
        'technology-review-evidence': () => ({ state: 'current' }),
        'cv-prepare-status': (input) => ({
          preparation: input.requestId === undefined ? latest : null,
        }),
        'cv-prepare': (input) => admissions.push(input),
      }),
      allowed: () => true,
      later,
    });
    try {
      later[0]();
      await delay(0);
    } finally {
      await audit.stop();
    }
    assert.deepEqual(admissions, expected ? [expected] : []);
  }
});

test('maintenance restores only an explicitly armed standalone workplace observer', async (t) => {
  const fingerprint = 'a'.repeat(64);
  const changeId = 'en:jobs.0.description';
  for (const [label, overrides, expected] of [
    ['same reviewed workplace', {}, true],
    ['different reviewed field', { changeId: 'en:jobs.1.description' }, false],
    ['different review', { fingerprint: 'b'.repeat(64) }, false],
    ['no armed export', { refreshExportId: undefined }, false],
    ['no verified résumé', { hash: null }, false],
    ['application review', { reviewKind: 'application-bilingual' }, false],
    ['already tried observing', { observeExisting: true }, false],
  ]) {
    await t.test(label, async () => {
      const later = [];
      const admissions = [];
      const latest = {
        requestId: 'owner-cv-workplace',
        fingerprint,
        changeId,
        recordId: '31415',
        hash: 'verified-cv',
        refreshExportId: 'owner-cv-pair',
        openEditor: true,
        observeSave: true,
        state: 'interrupted',
        providerSaved: false,
        ...overrides,
      };
      const audit = cvAliasAuditFor({
        config: { browserSlot: 'jobs', everyMs: 1000, prepareAliases: true },
        getService: () => ({
          'technology-review-stored': () => ({
            review: { fingerprint, status: 'reviewed', selected: [changeId] },
          }),
          'technology-review-evidence': () => ({ state: 'current' }),
          'cv-prepare-status': ({ requestId }) => ({
            preparation: requestId === undefined ? latest : null,
          }),
          'cv-prepare': (input) => admissions.push(input),
        }),
        allowed: () => true,
        later,
      });
      try {
        later[0]();
        await delay(0);
        assert.equal(admissions.length, expected ? 1 : 0);
        if (expected) {
          const [admission] = admissions;
          assert.match(
            admission.requestId,
            /^cv-alias-owner-observe-[a-f0-9]{64}$/u
          );
          assert.deepEqual(admission, {
            browserSlot: 'jobs',
            fingerprint,
            changeId,
            requestId: admission.requestId,
            recordId: latest.recordId,
            refreshExportId: latest.refreshExportId,
            openEditor: true,
            observeSave: true,
            observeExisting: true,
          });
        }
      } finally {
        await audit.stop();
      }
    });
  }
});

test('new vacancy evidence waits for passive recovery of an interrupted automatic editor', async () => {
  const later = [];
  const firstAction = Promise.withResolvers();
  const readWhileAwaiting = Promise.withResolvers();
  const replanned = Promise.withResolvers();
  const fingerprint = 'c'.repeat(64);
  const browserSlot = 'jobs';
  const review = { fingerprint, status: 'reviewed', selected: ['en:about'] };
  const refreshExportId = `cv-alias-export-${fingerprint}`;
  let latest = {
    browserSlot,
    fingerprint,
    changeId: 'en:about',
    requestId: `cv-alias-${fingerprint}`,
    refreshExportId,
    openEditor: true,
    observeSave: true,
    state: 'interrupted',
    providerSaved: false,
  };
  const audit = cvAliasAuditFor({
    config: { browserSlot, everyMs: 25, prepareAliases: true },
    getService: () => ({
      'technology-review-stored': () => ({ review }),
      'technology-review-evidence': () => ({ state: 'stale' }),
      'cv-prepare-status': ({ requestId }) => {
        if (!requestId && latest.state === 'awaiting-save') {
          readWhileAwaiting.resolve();
        }
        return {
          preparation:
            !requestId || requestId === latest.requestId ? latest : null,
        };
      },
      'cv-prepare': (input) => {
        latest = { ...input, state: 'awaiting-save' };
        firstAction.resolve(input);
      },
      'technology-review-replan': (input) => {
        firstAction.resolve('replan');
        replanned.resolve(input);
        review.status = 'draft';
      },
    }),
    allowed: () => true,
    later,
  });
  try {
    later[0]();
    assert.deepEqual(
      await Promise.race([firstAction.promise, delay(250, null)]),
      {
        browserSlot,
        fingerprint,
        changeId: 'en:about',
        requestId: `cv-alias-observe-${fingerprint}`,
        refreshExportId,
        openEditor: true,
        observeSave: true,
        observeExisting: true,
      }
    );
    await Promise.race([
      readWhileAwaiting.promise,
      delay(250).then(() => assert.fail('The waiting editor was not checked')),
    ]);
    assert.equal(
      await Promise.race([replanned.promise, delay(50, 'waiting')]),
      'waiting'
    );
    latest = { ...latest, state: 'owner-cancelled' };
    assert.deepEqual(
      await Promise.race([replanned.promise, delay(250, null)]),
      {
        browserSlot,
        fingerprint,
      }
    );
  } finally {
    await audit.stop();
  }
});

test(
  'an exact server slot waits for an unlocked workspace before auditing',
  { timeout: 5000 },
  async (t) => {
    const { fixture: f, server } = await startFixture(t, {
      browserSlot: 'jobs',
      everyMs: 25,
    });
    const passcode = async (action, body) => {
      const response = await fetch(
        `http://127.0.0.1:${server.port}/api/passcode/${action}`,
        {
          method: 'POST',
          headers: { 'content-type': LINO_TEXT, accept: LINO_TEXT },
          body: encodeWire(body, LINO_TEXT),
        }
      );
      assert.equal(response.status, 200);
      await response.text();
    };
    const secret = randomUUID();
    await passcode('set', { passcode: secret });
    await passcode('lock', {});
    await addSpelling(f);
    await delay(100);
    assert.deepEqual((await f.store.get(reviewId)).review, f.review);
    await passcode('unlock', { passcode: secret });
    assert.equal((await waitForReplan(f)).replannedFrom, f.review.fingerprint);
  }
);

test(
  'maintenance waits for unlock when permission changes during alias admission',
  { timeout: 5000 },
  async (t) => {
    for (const [phase, holdAt] of [
      ['queue status', 2],
      ['preparation lookup', 3],
    ]) {
      await t.test(phase, async () => {
        let opened = 0;
        const fixture = await cvPrepareFixture({
          openEditor: async () => {
            opened++;
          },
        });
        const { store, service, review } = fixture;
        const requestId = `cv-alias-${review.fingerprint}`;
        const record = `jobs-cv-prepare:${requestId}`;
        const lookup = Promise.withResolvers();
        const release = Promise.withResolvers();
        const admission = Promise.withResolvers();
        const get = store.get.bind(store);
        let reads = 0;
        let unlocked = true;
        store.get = async (id) => {
          if (id === record && ++reads === holdAt) {
            lookup.resolve();
            await release.promise;
          }
          return get(id);
        };
        const start = () => {
          const later = [];
          const audit = cvAliasAuditFor({
            config: {
              browserSlot: 'jobs',
              everyMs: 1000,
              prepareAliases: true,
            },
            getService: () => ({
              ...service,
              'cv-prepare': async (...args) => {
                try {
                  return await service['cv-prepare'](...args);
                } finally {
                  admission.resolve();
                }
              },
            }),
            allowed: () => unlocked,
            later,
          });
          later[0]();
          return audit;
        };
        let audit = start();
        try {
          await Promise.race([
            lookup.promise,
            delay(500).then(() =>
              assert.fail('Admission lookup did not start')
            ),
          ]);
          unlocked = false;
          release.resolve();
          await admission.promise;
          await audit.stop();
          assert.equal(opened, 0);
          assert.ok(!(await get(record)));

          unlocked = true;
          audit = start();
          for (let attempt = 0; opened === 0 && attempt < 20; attempt++) {
            await delay(25);
          }
          assert.equal(opened, 1);
          assert.equal((await get(record)).requestId, requestId);
        } finally {
          release.resolve();
          await audit.stop();
          await fixture.close();
        }
      });
    }
  }
);

test(
  'an opt-in alias reviewer opens only the next queued edit and waits for verified Save',
  { timeout: 8000 },
  async () => {
    const saved = [Promise.withResolvers(), Promise.withResolvers()];
    const opened = [Promise.withResolvers(), Promise.withResolvers()];
    const admission = (index) =>
      Promise.race([opened[index].promise, delay(1200, 'not admitted')]);
    let admissions = 0;
    let server;
    const fixture = await cvWorkplaceFieldsFixture({
      observeSave: async ({ change, update }) => {
        const index = admissions - 1;
        await update({ state: 'awaiting-save' });
        opened[index].resolve(change.language);
        await saved[index].promise;
        return {
          state: 'saved',
          ownerSave: {
            savedAt: new Date().toISOString(),
            proposalRetained: true,
            exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
          },
        };
      },
    });
    fixture.routeOptions.service.cvPrepare.openEditor = async ({ run }) => {
      admissions++;
      await run({});
    };
    fixture.prepare(({ withPrepared, change }) => withPrepared(change));
    const { service } = fixture;
    const review = async (proposal) => {
      const { plan } = await service['cv-workplace-plan'](proposal);
      const { plan: reviewed } = await service['cv-workplace-review']({
        fingerprint: plan.fingerprint,
      });
      return reviewed.fingerprint;
    };
    try {
      const ru = fixture.sources.find(
        ({ identity }) => identity.language === 'ru'
      ).identity;
      const fingerprint = await review(fixture.proposal);
      const counterpartFingerprint = await review({
        ...fixture.proposal,
        exportId: ru.exportId,
        hash: ru.hash,
        recordId: '456',
        fields: { position: 'Новая должность' },
      });
      await service['cv-workplace-queue-add']({
        fingerprint,
        counterpartFingerprint,
      });
      server = await startAuditHost(fixture, {
        browserSlot: 'jobs',
        everyMs: 25,
        prepareWorkplaces: true,
      });
      assert.equal(await admission(0), 'en');
      await delay(50);
      assert.equal(admissions, 1);
      assert.deepEqual(
        (await service['cv-workplace-queue']({})).items.map(
          ({ status }) => status
        ),
        ['pending', 'pending']
      );
      saved[0].resolve();
      assert.equal(await admission(1), 'ru');
      saved[1].resolve();
      const { items } = await service['cv-workplace-queue']({});
      await service['cv-prepare-drain'](items[1]);
      assert.deepEqual(
        (await service['cv-workplace-queue']({})).items.map(
          ({ status }) => status
        ),
        ['saved', 'saved']
      );
      assert.equal(admissions, 2);
      assert.equal(fixture.calls.attached, 0);
    } finally {
      for (const save of saved) {
        save.resolve();
      }
      await server?.close();
      await fixture.close();
    }
  }
);

test(
  'stopping the alias audit drains the active check and drops its pending replan',
  { timeout: 5000 },
  async () => {
    const later = [];
    const checking = Promise.withResolvers();
    const evidence = Promise.withResolvers();
    const audit = cvAliasAuditFor({
      config: { browserSlot: 'jobs', everyMs: 25 },
      getService: () => ({
        'technology-review-stored': () => ({
          review: { fingerprint: 'review' },
        }),
        'technology-review-evidence': () => {
          checking.resolve();
          return evidence.promise;
        },
        'technology-review-replan': () => assert.fail('Unexpected replan'),
      }),
      allowed: () => true,
      log: assert.fail,
      later,
    });
    later[0]();
    await checking.promise;
    const drained = audit.stop();
    assert.equal(
      await Promise.race([drained, Promise.resolve('pending')]),
      'pending'
    );
    evidence.resolve({ state: 'stale' });
    await drained;
  }
);

import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { cvWorkplaceFieldsFixture } from '../../experiments/issue-56/cv-workplace-fields-fixture.mjs';
import { bilingualTechnologyCv } from '../../experiments/issue-56/cv-technology-fixture.mjs';
import { createVacancyService } from '../src/jobs/service.js';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { createVacancyApi } from '../src/web/vacancy-api.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { createLinoTextStore } from '../src/storage/lino-store.js';
import { wrapSecretStore } from '../src/storage/secret-store.js';
import { cvWorkplaceCommandInput } from '../src/cli/cv-workplace-command.js';

const reviewUpdate = async (service, proposal) => {
  const { plan } = await service['cv-workplace-plan'](proposal);
  return service['cv-workplace-review']({
    fingerprint: plan.fingerprint,
  });
};

test('withdrawing the pending workplace preserves its review and releases the next edit', async (t) => {
  const {
    service,
    calls,
    proposal,
    store,
    artifactRoot,
    cvPrepare,
    routeOptions,
    close,
  } = await cvWorkplaceFieldsFixture();
  t.after(close);
  const first = (await reviewUpdate(service, proposal)).plan;
  const second = (
    await reviewUpdate(service, {
      ...proposal,
      fields: { ...proposal.fields, description: 'Another reviewed edit.' },
    })
  ).plan;
  for (const { fingerprint } of [first, second]) {
    await service['cv-workplace-queue-add']({ fingerprint });
  }
  const selection = { fingerprint: first.fingerprint };
  await withRoutes(async (base, _, { context }) => {
    context.vacancies = service;
    for (const type of [LINO_TEXT, LINO_BINARY]) {
      const answer = await wirePost(
        base,
        'cv-workplace-queue-withdraw',
        selection,
        type
      );
      assert.equal(answer.status, 200);
      assert.equal(answer.value.items[0].status, 'withdrawn');
      assert.equal(answer.value.items[0].fingerprint, first.fingerprint);
    }
  }, routeOptions);
  const commands = createVacancyCommands({
    openStore: async () => store,
    artifactRoot,
    cvPrepare,
  });
  const output = [];
  assert.equal(
    await commands['vacancies-cv-workplace-queue-withdraw'](selection, (line) =>
      output.push(line)
    ),
    0
  );
  assert.equal(decodeWire(output.at(-1)).items[0].status, 'withdrawn');
  await assert.rejects(
    service['cv-workplace-queue-prepare']({
      ...selection,
      requestId: randomUUID(),
    }),
    { code: 'jobs-cv-conflict' }
  );
  const queue = await service['cv-workplace-queue']({});
  assert.deepEqual(
    queue.items.map((row) => row.status),
    ['withdrawn', 'pending']
  );
  assert.equal(
    (await service['cv-workplace-queue-add'](selection)).item.status,
    'withdrawn'
  );
  assert.equal(calls.attached, 0);
});

test('maintenance retries the queued workplace ID after a lock during admission', async (t) => {
  let opened = 0;
  const fixture = await cvWorkplaceFieldsFixture({
    openEditor: async () => {
      opened++;
    },
  });
  t.after(fixture.close);
  const { service, store, proposal } = fixture;
  const { plan } = await reviewUpdate(service, proposal);
  await service['cv-workplace-queue-add']({ fingerprint: plan.fingerprint });
  const get = store.get.bind(store);
  const lookup = Promise.withResolvers();
  const release = Promise.withResolvers();
  let reads = 0;
  let unlocked = true;
  store.get = async (id) => {
    if (id.startsWith('jobs-cv-prepare:') && ++reads === 2) {
      lookup.resolve(id);
      await release.promise;
    }
    return get(id);
  };
  const maintain = () =>
    service.maintainCvWorkplaceQueue({
      browserSlot: 'jobs',
      active: () => unlocked,
    });
  const pending = maintain();
  try {
    const record = await Promise.race([
      lookup.promise,
      setTimeout(1000).then(() =>
        assert.fail('Admission lookup did not start')
      ),
    ]);
    unlocked = false;
    release.resolve();
    assert.equal(await pending, true);
    assert.equal(opened, 0);
    assert.ok(!(await get(record)));
    const { items } = await service['cv-workplace-queue']({});
    assert.equal(items[0].status, 'pending');
    assert.equal(record, `jobs-cv-prepare:${items[0].requestId}`);
    unlocked = true;
    assert.equal(await maintain(), true);
    assert.equal(opened, 1);
    assert.equal((await get(record)).requestId, items[0].requestId);
  } finally {
    release.resolve();
    await pending;
  }
});

test('a queued workplace requires its queue to start a new Save observer', async () => {
  const fixture = await cvWorkplaceFieldsFixture({
    observeSave: async () => ({ state: 'cancelled' }),
  });
  const { service, calls } = fixture;
  try {
    const { plan } = await reviewUpdate(service, fixture.proposal);
    await service['cv-workplace-queue-add']({ fingerprint: plan.fingerprint });
    const input = {
      fingerprint: plan.fingerprint,
      changeId: 'en:workplace',
      reviewKind: 'workplace',
      recordId: plan.recordId,
      requestId: randomUUID(),
      observeSave: true,
    };
    await assert.rejects(service['cv-prepare'](input), {
      code: 'jobs-cv-workplace-pending',
    });
    await withRoutes(async (base, _, { context }) => {
      context.vacancies = service;
      for (const type of [LINO_TEXT, LINO_BINARY]) {
        const answer = await wirePost(base, 'cv-prepare', input, type);
        assert.equal(answer.status, 409);
        assert.equal(answer.value.code, 'jobs-cv-workplace-pending');
      }
    }, fixture.routeOptions);
    const commands = createVacancyCommands({
      openStore: async () => fixture.store,
      artifactRoot: fixture.artifactRoot,
      cvPrepare: fixture.cvPrepare,
    });
    await assert.rejects(
      commands['vacancies-cv-prepare'](
        {
          fingerprint: plan.fingerprint,
          'change-id': input.changeId,
          'review-kind': input.reviewKind,
          'record-id': input.recordId,
          'observe-save': 'true',
        },
        () => assert.fail('A refused observer cannot issue a receipt')
      ),
      { code: 'jobs-cv-workplace-pending' }
    );
    assert.equal(calls.attached, 0);
    const { items } = await service['cv-workplace-queue']({});
    assert.equal(items[0].status, 'pending');
    assert.equal(items[0].requestId, undefined);
  } finally {
    await fixture.close();
  }
});

test('a queued existing workplace can wait for owner Save in a dedicated editor', async () => {
  const saved = Promise.withResolvers();
  const fixture = await cvWorkplaceFieldsFixture();
  const calls = [];
  const service = createVacancyService({
    ...fixture.routeOptions.service,
    store: fixture.store,
    readSearch: async () => ({ cards: [], batches: 1, limit: 50 }),
    cvPrepare: {
      ...fixture.cvPrepare,
      openEditor: async ({ sourceSlot, hash, observeExisting, run }) => {
        calls.push({ sourceSlot, hash, observeExisting });
        await run({});
      },
      prepare: ({ withPrepared, change }) => withPrepared(change),
      observeSave: async ({ change, update }) => {
        await update({ state: 'awaiting-save' });
        await saved.promise;
        return {
          state: 'saved',
          ownerSave: {
            savedAt: new Date().toISOString(),
            proposalRetained: true,
            exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
          },
        };
      },
    },
  });
  try {
    const { plan } = await reviewUpdate(service, fixture.proposal);
    await service['cv-workplace-queue-add']({ fingerprint: plan.fingerprint });
    const input = await cvWorkplaceCommandInput('cv-workplace-queue-prepare', {
      fingerprint: plan.fingerprint,
      'request-id': randomUUID(),
      'open-editor': 'true',
      'observe-existing': 'true',
    });
    assert.equal(input.openEditor, true);
    await assert.rejects(
      service['cv-workplace-queue-prepare']({
        ...input,
        targetId: 'earlierTab',
      }),
      { code: 'jobs-cv-options' }
    );
    const queued = await service['cv-workplace-queue-prepare'](input);
    assert.equal(queued.preparation.state, 'awaiting-save');
    assert.equal(queued.preparation.providerSaved, false);
    assert.equal(queued.preparation.editorBrowserSlot, 'cv-aliases');
    assert.deepEqual(calls, [
      {
        sourceSlot: 'jobs',
        hash: fixture.proposal.hash,
        observeExisting: true,
      },
    ]);
    assert.equal(fixture.calls.attached, 0);
    assert.deepEqual(
      await service['cv-workplace-queue-prepare'](input),
      queued
    );
    assert.deepEqual(
      await service['cv-prepare']({
        ...input,
        changeId: 'en:workplace',
        reviewKind: 'workplace',
        recordId: plan.recordId,
        observeSave: true,
      }),
      queued
    );
    await assert.rejects(
      service['cv-workplace-queue-prepare']({ ...input, openEditor: false }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal((await service.search({ query: 'Python' })).batches, 1);
    saved.resolve();
    await service['cv-prepare-drain'](queued.preparation);
    assert.equal(
      (await service['cv-workplace-queue']({})).items[0].status,
      'saved'
    );
    await withRoutes(async (base, _, { context }) => {
      context.vacancies = service;
      for (const type of [LINO_TEXT, LINO_BINARY]) {
        const api = createVacancyApi({
          report: async (route, data) => {
            const result = await wirePost(
              base,
              route.split('/').at(-1),
              data,
              type
            );
            assert.equal(result.status, 200);
            return result.value;
          },
        });
        const result = await api.vacancyCvWorkplaceQueuePrepare(input);
        assert.equal(result.preparation.state, 'saved');
        assert.equal(result.preparation.openEditor, true);
      }
    }, fixture.routeOptions);
    assert.equal(calls.length, 1);
  } finally {
    saved.resolve();
    await service.stop();
    await fixture.close();
  }
});

test('a bilingual workplace pair admits Russian only after the verified English Save', async () => {
  const saves = Array.from({ length: 3 }, () => Promise.withResolvers());
  let nextSave = 0;
  const fixture = await cvWorkplaceFieldsFixture({
    observeSave: async ({ change, update }) => {
      const ownerSave = saves[nextSave++];
      await update({ state: 'awaiting-save' });
      return {
        state: 'saved',
        ownerSave: {
          savedAt: new Date().toISOString(),
          proposalRetained: await ownerSave.promise,
          exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
        },
      };
    },
  });
  const { service, calls } = fixture;
  fixture.prepare(({ withPrepared, change }) => withPrepared(change));
  try {
    const ruSource = fixture.sources.find(
      (row) => row.identity.language === 'ru'
    ).identity;
    const { plan: en } = await reviewUpdate(service, fixture.proposal);
    const { plan: ru } = await reviewUpdate(service, {
      ...fixture.proposal,
      exportId: ruSource.exportId,
      hash: ruSource.hash,
      recordId: '456',
      fields: { position: 'Новая должность' },
    });
    const inputs = {
      fingerprint: ru.fingerprint,
      counterpartFingerprint: en.fingerprint,
    };
    await assert.rejects(
      service['cv-workplace-queue-add']({
        ...inputs,
        counterpartFingerprint: ru.fingerprint,
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.deepEqual(await service['cv-workplace-queue']({}), { items: [] });
    const commands = createVacancyCommands({
      openStore: async () => fixture.store,
      artifactRoot: fixture.artifactRoot,
    });
    let queued;
    assert.equal(
      await commands['vacancies-cv-workplace-queue-add'](
        {
          fingerprint: inputs.fingerprint,
          'counterpart-fingerprint': inputs.counterpartFingerprint,
        },
        (wire) => {
          queued = decodeWire(wire);
        }
      ),
      0
    );
    assert.deepEqual(
      queued.items.map((row) => [row.language, row.fingerprint]),
      [
        ['en', en.fingerprint],
        ['ru', ru.fingerprint],
      ]
    );
    await withRoutes(async (base) => {
      for (const type of [LINO_TEXT, LINO_BINARY]) {
        const api = createVacancyApi({
          report: async (path, data) => {
            const result = await wirePost(
              base,
              path.split('/').at(-1),
              data,
              type
            );
            assert.equal(result.status, 200);
            return result.value;
          },
        });
        assert.deepEqual(
          await api.vacancyCvWorkplaceQueueAdd({
            fingerprint: en.fingerprint,
            counterpartFingerprint: ru.fingerprint,
          }),
          queued
        );
      }
    }, fixture.routeOptions);
    const second = { fingerprint: ru.fingerprint, requestId: randomUUID() };
    await assert.rejects(service['cv-workplace-queue-prepare'](second), {
      code: 'jobs-cv-conflict',
    });
    await assert.rejects(
      service['cv-prepare']({
        ...second,
        changeId: 'ru:workplace',
        reviewKind: 'workplace',
        recordId: ru.recordId,
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal(calls.attached, 0);
    const first = await service['cv-workplace-queue-prepare']({
      next: true,
      requestId: randomUUID(),
    });
    await assert.rejects(service['cv-workplace-queue-withdraw'](second), {
      code: 'jobs-cv-conflict',
    });
    await assert.rejects(service['cv-workplace-queue-prepare'](second), {
      code: 'jobs-cv-conflict',
    });
    saves[0].resolve(false);
    await service['cv-prepare-drain'](first.preparation);
    await assert.rejects(service['cv-workplace-queue-prepare'](second), {
      code: 'jobs-cv-conflict',
    });
    assert.equal(calls.attached, 1);
    const retried = await service['cv-workplace-queue-prepare']({
      next: true,
      requestId: randomUUID(),
    });
    assert.equal(retried.preparation.language, 'en');
    saves[1].resolve(true);
    await service['cv-prepare-drain'](retried.preparation);
    const russian = await service['cv-workplace-queue-prepare'](second);
    assert.equal(russian.preparation.language, 'ru');
    assert.equal(russian.preparation.state, 'awaiting-save');
    saves[2].resolve(true);
    await service['cv-prepare-drain'](russian.preparation);
    const status = await service['cv-workplace-queue']({});
    assert.deepEqual(
      status.items.map((row) => row.status),
      ['saved', 'saved']
    );
    assert.equal(calls.attached, 3);
  } finally {
    for (const save of saves) {
      save.resolve(true);
    }
    await fixture.close();
  }
});

for (const englishSaved of [false, true]) {
  test(`withdrawal preserves verified work in an ${englishSaved ? 'already started' : 'untouched'} bilingual pair`, async (t) => {
    const saved = Promise.withResolvers();
    const fixture = await cvWorkplaceFieldsFixture({
      observeSave: async ({ change, update }) => {
        await update({ state: 'awaiting-save' });
        await saved.promise;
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
    t.after(async () => {
      saved.resolve();
      await fixture.close();
    });
    const { service, calls, proposal } = fixture;
    fixture.prepare(({ withPrepared, change }) => withPrepared(change));
    const ruSource = fixture.sources.find(
      ({ identity }) => identity.language === 'ru'
    ).identity;
    const { plan: en } = await reviewUpdate(service, proposal);
    const { plan: ru } = await reviewUpdate(service, {
      ...proposal,
      exportId: ruSource.exportId,
      hash: ruSource.hash,
      recordId: '456',
      fields: { position: 'Новая должность' },
    });
    const selection = { fingerprint: ru.fingerprint };
    await service['cv-workplace-queue-add']({
      ...selection,
      counterpartFingerprint: en.fingerprint,
    });
    if (englishSaved) {
      const { preparation } = await service['cv-workplace-queue-prepare']({
        next: true,
        requestId: randomUUID(),
      });
      saved.resolve();
      await service['cv-prepare-drain'](preparation);
    }
    const result = await service['cv-workplace-queue-withdraw'](selection);
    assert.deepEqual(
      result.items.map((row) => row.status),
      [englishSaved ? 'saved' : 'withdrawn', 'withdrawn']
    );
    assert.deepEqual(
      await service['cv-workplace-queue-withdraw'](selection),
      result
    );
    assert.deepEqual(await service['cv-workplace-queue']({}), result);
    assert.equal(
      await service.maintainCvWorkplaceQueue({
        browserSlot: 'jobs',
        active: () => true,
      }),
      false
    );
    assert.equal(calls.attached, englishSaved ? 1 : 0);
  });
}

test('maintenance only observes an interrupted dedicated draft once', async () => {
  const fixture = await cvWorkplaceFieldsFixture();
  const modes = [];
  const service = createVacancyService({
    ...fixture.routeOptions.service,
    store: fixture.store,
    cvPrepare: {
      ...fixture.cvPrepare,
      openEditor: async ({ observeExisting, run }) => {
        modes.push(Boolean(observeExisting));
        await run({});
      },
      prepare: ({ withPrepared, change }) => withPrepared(change),
      observeSave: async () => ({ state: 'observation-stopped' }),
    },
  });
  try {
    const { plan } = await reviewUpdate(service, fixture.proposal);
    await service['cv-workplace-queue-add']({ fingerprint: plan.fingerprint });
    const input = { browserSlot: 'jobs', active: () => true };
    assert.equal(
      await service.maintainCvWorkplaceQueue({ ...input, active: () => false }),
      true
    );
    assert.deepEqual(modes, []);
    assert.equal(await service.maintainCvWorkplaceQueue(input), true);
    const first = (await service['cv-workplace-queue']({})).items[0];
    await service['cv-prepare-drain'](first);
    const id = `jobs-cv-prepare:${first.requestId}`;
    await fixture.store.put({
      ...(await fixture.store.get(id)),
      state: 'awaiting-save',
    });
    assert.equal(await service.maintainCvWorkplaceQueue(input), true);
    const recovered = (await service['cv-workplace-queue']({})).items[0];
    await service['cv-prepare-drain'](recovered);
    assert.notEqual(recovered.requestId, first.requestId);
    assert.equal(recovered.status, 'pending');
    assert.equal(await service.maintainCvWorkplaceQueue(input), true);
    assert.deepEqual(modes, [false, true]);
    assert.equal(fixture.calls.attached, 0);
  } finally {
    await service.stop();
    await fixture.close();
  }
});

test('bilingual queue admission requires a unique approved counterpart', async () => {
  const fixture = await cvWorkplaceFieldsFixture({
    selected: [],
    sourceCv: (language) => {
      const cv = bilingualTechnologyCv(language);
      if (language === 'ru') {
        cv.jobs.push({
          ...cv.jobs[0],
          position: 'Another role in those dates',
        });
      }
      return cv;
    },
  });
  const { service } = fixture;
  try {
    const ruSource = fixture.sources.find(
      (row) => row.identity.language === 'ru'
    ).identity;
    const { plan: en } = await reviewUpdate(service, fixture.proposal);
    const { plan: ru } = await reviewUpdate(service, {
      ...fixture.proposal,
      exportId: ruSource.exportId,
      hash: ruSource.hash,
      recordId: '456',
      fields: { position: 'Новая должность' },
    });
    await assert.rejects(
      service['cv-workplace-queue-add']({
        fingerprint: en.fingerprint,
        counterpartFingerprint: ru.fingerprint,
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.deepEqual(await service['cv-workplace-queue']({}), { items: [] });
    assert.equal(fixture.calls.attached, 0);
  } finally {
    await fixture.close();
  }
});

test('standalone alias maintenance waits for queued edits while exact receipts still replay', async () => {
  const saved = Promise.withResolvers();
  const fixture = await cvWorkplaceFieldsFixture({
    observeSave: async ({ change, update }) => {
      await update({ state: 'awaiting-save' });
      await saved.promise;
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
  const { service, calls } = fixture;
  fixture.prepare(({ withPrepared, change }) => withPrepared?.(change));
  try {
    const finished = await service['cv-prepare'](fixture.input);
    assert.equal(finished.preparation.state, 'prepared');
    const { plan } = await reviewUpdate(service, fixture.proposal);
    await service['cv-workplace-queue-add']({
      fingerprint: plan.fingerprint,
    });
    const later = { ...fixture.input, requestId: randomUUID() };
    assert.deepEqual(await service['cv-prepare'](fixture.input), finished);
    await assert.rejects(service['cv-prepare'](later), {
      code: 'jobs-cv-workplace-pending',
    });
    assert.equal(calls.attached, 1);
    assert.deepEqual(await service['cv-prepare-status'](later), {
      preparation: null,
    });
    const { preparation } = await service['cv-workplace-queue-prepare']({
      next: true,
      requestId: randomUUID(),
    });
    assert.equal(preparation.state, 'awaiting-save');
    await assert.rejects(service['cv-prepare'](later), {
      code: 'jobs-cv-workplace-pending',
    });
    saved.resolve();
    await service['cv-prepare-drain'](preparation);
    assert.equal(
      (await service['cv-prepare'](later)).preparation.state,
      'prepared'
    );
    assert.equal(calls.attached, 3);
  } finally {
    saved.resolve();
    await fixture.close();
  }
});

test('ordered workplace preparation waits for the verified editor to release', async () => {
  const fixture = await cvWorkplaceFieldsFixture();
  const clicked = Promise.withResolvers();
  const detaching = Promise.withResolvers();
  const release = Promise.withResolvers();
  const service = createVacancyService({
    ...fixture.routeOptions.service,
    store: fixture.store,
    cvPrepare: {
      ...fixture.cvPrepare,
      attach: async (input) => {
        const session = await fixture.cvPrepare.attach(input);
        return {
          ...session,
          detach: async () => {
            detaching.resolve();
            await release.promise;
            await session.detach();
          },
        };
      },
      observeSave: async ({ change, update }) => {
        await update({ state: 'awaiting-save' });
        await clicked.promise;
        return {
          state: 'saved',
          ownerSave: {
            savedAt: new Date().toISOString(),
            proposalRetained: true,
            exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
          },
        };
      },
    },
  });
  fixture.prepare(({ change, withPrepared }) => withPrepared(change));
  try {
    const first = await reviewUpdate(service, fixture.proposal);
    const second = await reviewUpdate(service, {
      ...fixture.proposal,
      fields: { position: 'Second queued role' },
    });
    for (const { plan } of [first, second]) {
      await service['cv-workplace-queue-add']({
        fingerprint: plan.fingerprint,
      });
    }
    const { preparation: current } = await service[
      'cv-workplace-queue-prepare'
    ]({
      next: true,
      requestId: randomUUID(),
    });
    assert.equal(current.state, 'awaiting-save');
    clicked.resolve();
    await detaching.promise;
    const next = service['cv-workplace-queue-prepare']({
      next: true,
      requestId: randomUUID(),
    });
    try {
      assert.equal(
        await Promise.race([next, setTimeout(50, 'waiting')]),
        'waiting'
      );
      assert.equal(fixture.calls.attached, 1);
    } finally {
      release.resolve();
      await service['cv-prepare-drain'](current);
      await Promise.allSettled([next]);
    }
    assert.equal((await next).preparation.fingerprint, second.plan.fingerprint);
    assert.equal(fixture.calls.attached, 2);
  } finally {
    clicked.resolve();
    release.resolve();
    await service.stop();
    await fixture.close();
  }
});

test('workplace queue reopens from private storage and consumes only the verified reviewed Save', async () => {
  const fixture = await cvWorkplaceFieldsFixture();
  const { calls } = fixture;
  const path = join(fixture.artifactRoot, 'workplace-queue.lino');
  const passphrase = randomUUID();
  const open = async () =>
    wrapSecretStore({ inner: await createLinoTextStore(path), passphrase });
  let store;
  let service;
  const verify = Promise.withResolvers();
  fixture.prepare(async ({ change, withPrepared }) => {
    calls.prepared++;
    return withPrepared(change);
  });
  const options = {
    artifactRoot: fixture.artifactRoot,
    cvPrepare: {
      ...fixture.cvPrepare,
      observeSave: async ({ change, update }) => {
        await update({ state: 'awaiting-save' });
        const proposalRetained = await verify.promise;
        return {
          state: 'saved',
          ownerSave: {
            savedAt: new Date().toISOString(),
            proposalRetained,
            exports: [{ hash: change.hash, sha256: 'a'.repeat(64) }],
          },
        };
      },
    },
  };
  try {
    store = await open();
    for (const row of fixture.rows) {
      await store.put(row);
    }
    service = createVacancyService({ ...options, store });
    const { plan } = await reviewUpdate(service, fixture.proposal);
    const another = await reviewUpdate(service, {
      ...fixture.proposal,
      fields: { position: 'queue-owner-private-role' },
    });
    const input = { fingerprint: plan.fingerprint };
    const second = { fingerprint: another.plan.fingerprint };
    const { item } = await service['cv-workplace-queue-add'](input);
    assert.equal(item.status, 'pending');
    assert.deepEqual(await service['cv-workplace-queue-add'](input), { item });
    await service['cv-workplace-queue-add'](second);
    assert.equal(calls.attached, 0);
    await service.stop();
    await store.rawStore.close();
    const onDisk = await readFile(path, 'utf8');
    const sealed = onDisk
      .split('\n')
      .filter((line) => line.includes('secret:jobs-cv-workplace-queue'));
    assert.ok(sealed.length);
    assert.doesNotMatch(sealed.join('\n'), /queue-owner-private-role/u);
    store = await open();
    service = createVacancyService({ ...options, store });
    assert.equal((await service['cv-workplace-queue']({})).items.length, 2);
    assert.deepEqual(
      await service['cv-workplace-queue']({ browserSlot: 'other' }),
      { items: [] }
    );
    await assert.rejects(
      service['cv-workplace-queue-prepare']({
        ...second,
        next: true,
        requestId: randomUUID(),
      }),
      { code: 'jobs-cv-conflict' }
    );
    const request = { next: true, requestId: randomUUID() };
    const active = await service['cv-workplace-queue-prepare'](request);
    assert.equal(active.preparation.state, 'awaiting-save');
    assert.equal(active.preparation.fingerprint, plan.fingerprint);
    assert.deepEqual(
      await service['cv-workplace-queue-prepare'](request),
      active
    );
    await assert.rejects(
      service['cv-workplace-queue-prepare']({
        next: true,
        requestId: randomUUID(),
      }),
      { code: 'jobs-cv-conflict' }
    );
    await assert.rejects(
      service['cv-workplace-queue-prepare']({
        ...second,
        requestId: request.requestId,
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal(calls.attached, 1);
    verify.resolve(true);
    await service['cv-prepare-drain'](request);
    await service.stop();
    await store.rawStore.close();
    store = await open();
    service = createVacancyService({ ...options, store });
    const { items } = await service['cv-workplace-queue']({});
    const saved = items.find((entry) => entry.fingerprint === plan.fingerprint);
    assert.equal(saved.status, 'saved');
    assert.equal(saved.attemptState, 'saved');
    const replay = await service['cv-workplace-queue-prepare'](request);
    assert.equal(replay.preparation.fingerprint, plan.fingerprint);
    assert.equal(replay.preparation.state, 'saved');
    assert.equal(
      items.find((entry) => entry.fingerprint === second.fingerprint).status,
      'pending'
    );
    await assert.rejects(
      service['cv-workplace-queue-prepare']({
        ...input,
        requestId: randomUUID(),
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal(calls.attached, 1);
    const successor = await service['cv-workplace-queue-prepare']({
      ...second,
      next: true,
      requestId: randomUUID(),
    });
    assert.equal(successor.preparation.fingerprint, second.fingerprint);
    assert.equal(calls.attached, 2);
  } finally {
    verify.resolve(false);
    await service?.stop();
    await store?.rawStore.close();
    await fixture.close();
  }
});

test('workplace queue protects owner data and keeps revised and cancelled attempts pending over Lino and CLI', async () => {
  const fixture = await cvWorkplaceFieldsFixture();
  const { service, calls } = fixture;
  const cvPrepare = {
    ...fixture.cvPrepare,
    observeSave: async ({ change }) => ({
      state: 'saved',
      ownerSave: {
        savedAt: new Date().toISOString(),
        proposalRetained: false,
        exports: [{ hash: change.hash, sha256: 'b'.repeat(64) }],
      },
    }),
  };
  fixture.prepare(({ change, withPrepared }) => withPrepared(change));
  try {
    const { plan } = await reviewUpdate(service, fixture.proposal);
    const input = { browserSlot: 'jobs', fingerprint: plan.fingerprint };
    const draft = await service['cv-workplace-plan'](fixture.proposal);
    await assert.rejects(
      service['cv-workplace-queue-add']({
        fingerprint: draft.plan.fingerprint,
      }),
      { code: 'jobs-cv-conflict' }
    );
    await withRoutes(
      async (base) => {
        for (const type of [LINO_TEXT, LINO_BINARY]) {
          const api = createVacancyApi({
            get: async (path) => {
              const response = await fetch(`${base}${path}`, {
                headers: { accept: type },
              });
              assert.equal(response.status, 200);
              assert.equal(response.headers.get('cache-control'), 'no-store');
              return decodeWire(await response.arrayBuffer(), type);
            },
            report: async (path, data) => {
              const result = await wirePost(
                base,
                path.split('/').at(-1),
                data,
                type
              );
              if (path === '/api/vacancies/cv-prepare') {
                assert.equal(result.status, 409);
                return result.value;
              }
              assert.equal(result.status, 200);
              return result.value;
            },
          });
          const { item } = await api.vacancyCvWorkplaceQueueAdd(input);
          assert.equal(item.status, 'pending');
          await assert.rejects(
            api.vacancyCvPrepare({
              ...fixture.input,
              requestId: randomUUID(),
            }),
            { message: 'jobs-cv-workplace-pending' }
          );
          const request = { ...input, requestId: randomUUID() };
          const { preparation } = await api.vacancyCvWorkplaceQueuePrepare({
            ...request,
            next: true,
            changeId: 'en:workplace',
            recordId: plan.recordId,
            observeSave: true,
          });
          assert.equal(preparation.providerSaved, true);
          assert.equal(preparation.ownerSave.proposalRetained, false);
          const { items } = await api.vacancyCvWorkplaceQueue({
            browserSlot: 'jobs',
          });
          assert.equal(items.length, 1);
          assert.equal(items[0].status, 'pending');
          assert.equal(items[0].attemptState, 'saved');
          assert.equal(items[0].requestId, request.requestId);
        }
        const refused = await fetch(
          `${base}/api/vacancies/cv-workplace-queue`,
          {
            headers: {
              'sec-fetch-site': 'cross-site',
              origin: 'https://other.invalid',
            },
          }
        );
        assert.equal(refused.status, 403);
      },
      {
        ...fixture.routeOptions,
        service: { ...fixture.routeOptions.service, cvPrepare },
      }
    );

    const commands = createVacancyCommands({
      openStore: async () => fixture.store,
      artifactRoot: fixture.artifactRoot,
      cvPrepare,
    });
    const requestId = randomUUID();
    await service['cv-prepare-cancel']({ requestId });
    let output;
    const log = (wire) => {
      output = decodeWire(wire);
    };
    assert.equal(
      await commands['vacancies-cv-workplace-queue-prepare'](
        {
          next: true,
          'request-id': requestId,
        },
        log
      ),
      1
    );
    assert.equal(output.preparation.state, 'cancelled');
    assert.equal(await commands['vacancies-cv-workplace-queue']({}, log), 0);
    assert.equal(output.items[0].attemptState, 'cancelled');
    assert.equal(output.items[0].status, 'pending');
    assert.equal(calls.attached, 2);
  } finally {
    await fixture.close();
  }
});

test('a queued observation can verify an already-open draft and binds replay to that mode', async () => {
  const fixture = await cvWorkplaceFieldsFixture();
  const { service, calls } = fixture;
  const seen = [];
  fixture.prepare(({ observeExisting, change, withPrepared }) => {
    seen.push(observeExisting);
    if (observeExisting) {
      return withPrepared(change);
    }
    return { state: 'save-unconfirmed' };
  });
  const queued = createVacancyService({
    ...fixture.routeOptions.service,
    store: fixture.store,
    cvPrepare: {
      ...fixture.cvPrepare,
      observeSave: async () => ({ state: 'owner-cancelled' }),
    },
  });
  try {
    const { plan } = await reviewUpdate(service, fixture.proposal);
    const input = {
      fingerprint: plan.fingerprint,
      requestId: randomUUID(),
      observeExisting: true,
    };
    await queued['cv-workplace-queue-add'](input);
    const { preparation } = await queued['cv-workplace-queue-prepare'](input);
    assert.equal(preparation.observeExisting, true);
    assert.equal(preparation.state, 'owner-cancelled');
    assert.deepEqual(seen, [true]);
    await assert.rejects(
      queued['cv-workplace-queue-prepare']({
        ...input,
        observeExisting: false,
      }),
      { code: 'jobs-cv-conflict' }
    );
    assert.equal(calls.attached, 1);
    assert.equal(
      (await queued['cv-workplace-queue']({})).items[0].status,
      'pending'
    );
  } finally {
    await queued.stop();
    await fixture.close();
  }
});

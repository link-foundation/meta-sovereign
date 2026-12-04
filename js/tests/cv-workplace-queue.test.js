import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cvWorkplaceFieldsFixture } from '../../experiments/issue-56/cv-workplace-fields-fixture.mjs';
import { createVacancyService } from '../src/jobs/service.js';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { createVacancyApi } from '../src/web/vacancy-api.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { createLinoTextStore } from '../src/storage/lino-store.js';
import { wrapSecretStore } from '../src/storage/secret-store.js';

const reviewUpdate = async (service, proposal) => {
  const { plan } = await service['cv-workplace-plan'](proposal);
  return service['cv-workplace-review']({
    fingerprint: plan.fingerprint,
  });
};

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
    const request = { ...input, requestId: randomUUID() };
    const active = await service['cv-workplace-queue-prepare'](request);
    assert.equal(active.preparation.state, 'awaiting-save');
    assert.deepEqual(
      await service['cv-workplace-queue-prepare'](request),
      active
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
              assert.equal(result.status, 200);
              return result.value;
            },
          });
          const { item } = await api.vacancyCvWorkplaceQueueAdd(input);
          assert.equal(item.status, 'pending');
          const request = { ...input, requestId: randomUUID() };
          const { preparation } = await api.vacancyCvWorkplaceQueuePrepare({
            ...request,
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
          fingerprint: input.fingerprint,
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

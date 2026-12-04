import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { createVacancyService } from '../src/jobs/service.js';
import { createApplicationBatchApi } from '../src/web/application-batch-api.js';
import { LINO_TEXT, LINO_BINARY, decodeWire } from '../src/transport/lino.js';
import { withRoutes, wirePost } from './helpers/vacancy-routes.mjs';
import { discoveryFixture } from '../../experiments/issue-56/discovery-fixture.mjs';
import { resumeListFixture } from '../../experiments/issue-56/resume-list-fixture.mjs';

const input = {
  requestId: 'suggested-application',
  browserSlot: 'suggestions',
  coverLetter: 'Fixture cover letter',
  discoveryMaxPages: 1,
  discoveryMaxVacancies: 10,
  discoveryDurationMs: 120000,
  discoverySearch: { query: 'Rust developer', area: '1', remote: true },
  maxApplications: 1,
  testMode: true,
  confirm: true,
};
const client = (base, type) =>
  createApplicationBatchApi({
    get: async (path) => {
      const response = await fetch(`${base}${path}`, {
        headers: { accept: type },
      });
      assert.equal(response.status, 200);
      return decodeWire(
        await response.arrayBuffer(),
        response.headers.get('content-type')
      );
    },
    report: async (path, value) => {
      const result = await wirePost(base, path.split('/').at(-1), value, type);
      assert.equal(result.status, 200, JSON.stringify(result.value));
      return result.value;
    },
  });
const settle = async (status) => {
  for (let attempt = 0; attempt < 75; attempt++) {
    const { suggested } = await status();
    if (suggested && !suggested.active) {
      return suggested;
    }
    await delay(10);
  }
  assert.fail('Suggested application test receipt remained active');
};
const fixture = (t, options) =>
  discoveryFixture(t, {
    readResumes: async ({ browserSlot }) => resumeListFixture(browserSlot),
    ...options,
  });

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(
    `suggested vacancies hand off the observed résumé once through ${type}`,
    { timeout: 5000 },
    async (t) => {
      const f = fixture(t);
      await withRoutes(
        async (base) => {
          const api = client(base, type);
          const status = () => api.vacancyApplicationSuggestedStatus(input);
          assert.equal((await status()).suggested, null);
          for (const [changes, headers, expected] of [
            [{ confirm: false }, {}, 400],
            [{ coverLetter: '' }, {}, 400],
            [{ applicationSearchUrl: 'https://hh.ru/search/vacancy' }, {}, 400],
            [{ discoverySearch: { resume: 'manual' } }, {}, 400],
            [
              { discoverySearch: { url: 'https://hh.ru/search/vacancy' } },
              {},
              400,
            ],
            [{ discoverySearch: false }, {}, 400],
            [{}, { origin: 'https://foreign.invalid' }, 403],
          ]) {
            const response = await wirePost(
              base,
              'application-suggested-start',
              { ...input, ...changes },
              type,
              headers
            );
            assert.equal(response.status, expected);
          }
          assert.equal(f.searches.length, 0);
          assert.equal(
            (await api.vacancyApplicationSuggestedStart(input)).suggested.phase,
            'discovering'
          );
          const saved = await settle(status);
          assert.deepEqual(saved.discovery, {
            phase: 'completed',
            resume: 'russian-new',
            eligible: 1,
            resumeChoice: {
              hash: 'russian-new',
              reason: 'updated',
              languagePreference: 'ru',
              languageEvidence: 'title-hint',
            },
          });
          assert.equal(saved.phase, 'batch');
          const search = new URL(f.searches[0].url).searchParams;
          assert.equal(search.get('text'), 'Rust developer');
          assert.equal(search.get('area'), '1');
          assert.equal(search.get('work_format'), 'REMOTE');
          const [discovery] = await f.store.query((row) =>
            row.id.startsWith('secret:jobs-discovery:')
          );
          assert.equal(discovery.options.maxVacancies, 10);
          assert.equal(discovery.options.durationMs, 120000);
          const { batch } = await api.vacancyApplicationBatchStatus(input);
          assert.equal(batch.phase, 'completed');
          assert.equal(batch.discoveryRequestId, input.requestId);
          assert.equal(batch.total, 1);
          assert.equal(
            new URL(batch.settings.applicationSearchUrl).searchParams.get(
              'resume'
            ),
            'russian-new'
          );
          assert.deepEqual(
            (await api.vacancyApplicationSuggestedStart(input)).suggested,
            saved
          );
          assert.equal(
            (
              await wirePost(
                base,
                'application-suggested-start',
                { ...input, coverLetter: 'Changed' },
                type
              )
            ).status,
            409
          );
          assert.equal(
            (
              await wirePost(
                base,
                'application-suggested-start',
                {
                  ...input,
                  discoverySearch: {
                    ...input.discoverySearch,
                    resumeLanguage: 'en',
                  },
                },
                type
              )
            ).status,
            409
          );
          assert.equal(
            (
              await api.vacancyApplicationSuggestedStatus({
                ...input,
                browserSlot: 'foreign',
              })
            ).suggested,
            null
          );
          assert.equal(f.searches.length, 1);
        },
        { store: f.store, service: f.serviceOptions }
      );
      const reopened = createVacancyService(f.serviceOptions);
      t.after(() => reopened.stop());
      assert.equal(
        (await reopened['application-suggested-start'](input)).suggested.phase,
        'batch'
      );
      assert.equal(f.searches.length, 1);
    }
  );
}

test(
  'an existing standalone discovery cannot be adopted as a new suggestion run',
  { timeout: 5000 },
  async (t) => {
    const f = fixture(t);
    await f.service['discovery-start']({
      requestId: input.requestId,
      browserSlot: input.browserSlot,
      latestResume: true,
      maxPages: 1,
      confirm: true,
    });
    await f.service['discovery-drain'](input);
    await assert.rejects(f.service['application-suggested-start'](input), {
      code: 'jobs-application-batch-conflict',
    });
    assert.equal(
      (await f.service['application-batch-status'](input)).batch,
      null
    );
    assert.equal(f.searches.length, 1);
  }
);

test(
  'stop drains the exact suggestion search before admission',
  { timeout: 5000 },
  async (t) => {
    const started = Promise.withResolvers();
    let drained = false;
    const f = fixture(t, {
      readSearch: async (_url, { signal }) => {
        started.resolve();
        try {
          await delay(2000, undefined, { signal });
        } finally {
          drained = true;
        }
      },
    });
    const result = await f.service['application-suggested-start'](input);
    assert.equal(result.suggested.active, true);
    await started.promise;
    assert.equal(
      (await f.service['application-suggested-status'](input)).suggested.active,
      true
    );
    assert.equal(
      (
        await f.service['application-suggested-stop']({
          ...input,
          requestId: 'foreign',
        })
      ).suggested,
      null
    );
    assert.equal(drained, false);
    const stopped = await f.service['application-suggested-stop'](input);
    assert(drained);
    assert.equal(stopped.suggested.phase, 'stopped');
    assert.equal(stopped.suggested.active, false);
    assert.equal(
      (await f.service['application-batch-status'](input)).batch,
      null
    );
    assert.deepEqual(
      await f.service['application-suggested-start'](input),
      stopped
    );
  }
);

test(
  'stop during durable batch admission cannot open an application',
  { timeout: 5000 },
  async (t) => {
    const reached = Promise.withResolvers();
    const write = Promise.withResolvers();
    const f = fixture(t);
    const put = f.store.put.bind(f.store);
    f.store.put = async (record) => {
      if (
        record.id ===
        `secret:jobs-application-batch:${input.browserSlot}:${input.requestId}`
      ) {
        reached.resolve();
        await write.promise;
      }
      return put(record);
    };
    await f.service['application-suggested-start']({
      ...input,
      testMode: false,
    });
    await reached.promise;
    const stopping = f.service['application-suggested-stop'](input);
    write.resolve();
    const stopped = await stopping;
    assert.equal(stopped.suggested.phase, 'stopped');
    assert.equal(stopped.suggested.active, false);
    const { batch, application } =
      await f.service['application-batch-status'](input);
    assert.equal(batch.phase, 'interrupted');
    assert.equal(application, null);
  }
);

test(
  'stop during durable suggestion admission prevents discovery from starting',
  { timeout: 5000 },
  async (t) => {
    const reached = Promise.withResolvers();
    const write = Promise.withResolvers();
    const f = fixture(t);
    const put = f.store.put.bind(f.store);
    f.store.put = async (record) => {
      if (
        record.id ===
        `secret:jobs-suggested-application:${input.browserSlot}:${input.requestId}`
      ) {
        reached.resolve();
        await write.promise;
      }
      return put(record);
    };
    const starting = f.service['application-suggested-start'](input);
    await reached.promise;
    const stopping = f.service['application-suggested-stop'](input);
    write.resolve();
    const stopped = await stopping;
    const { suggested } = stopped;
    assert.equal(suggested.phase, 'stopped');
    assert.equal(suggested.active, false);
    assert.deepEqual(await starting, stopped);
    assert.deepEqual(
      await f.service['application-suggested-start'](input),
      stopped
    );
    assert.equal(f.searches.length, 0);
    assert.equal((await f.service['discovery-status'](input)).discovery, null);
  }
);

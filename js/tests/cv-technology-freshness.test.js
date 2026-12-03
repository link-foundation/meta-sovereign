import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { saveFreshReviewExport } from '../../experiments/issue-56/experience-review-fixture.mjs';
import { createVacancyApi } from '../src/web/vacancy-api.js';
import { createVacancyService } from '../src/jobs/service.js';
import { decodeWire, LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { wirePost, withRoutes } from './helpers/vacancy-routes.mjs';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';

const savedAt = '2026-11-13T00:00:00.000Z';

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

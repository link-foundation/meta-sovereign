import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { saveFreshReviewExport } from '../../experiments/issue-56/experience-review-fixture.mjs';
import { createVacancyApi } from '../src/web/vacancy-api.js';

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

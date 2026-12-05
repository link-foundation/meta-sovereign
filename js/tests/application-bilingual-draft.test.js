import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cvTechnologyFixture,
  bilingualApplicationCv,
} from '../../experiments/issue-56/cv-technology-fixture.mjs';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import { technologyVacancies } from '../../experiments/issue-56/technology-fixture.mjs';
import { saveFreshReviewExport } from '../../experiments/issue-56/experience-review-fixture.mjs';
import { LINO_BINARY, LINO_TEXT } from '../src/transport/lino.js';
import { withApplicationRouteFixture } from './helpers/application-controls.mjs';
import { wirePost } from './helpers/vacancy-routes.mjs';

for (const type of [LINO_TEXT, LINO_BINARY]) {
  test(`an active application can draft and approve its exact saved CV pair via ${type}`, async (t) => {
    const saved = await cvTechnologyFixture({
      sourceCv: bilingualApplicationCv,
    });
    t.after(saved.close);
    const fixture = applicationFixture({
      store: saved.store,
      application: { artifactRoot: saved.artifactRoot },
      vacancy: () => technologyVacancies()[0],
    });
    t.after(() => fixture.close());
    fixture.serviceOptions.artifactRoot = saved.artifactRoot;
    await withApplicationRouteFixture(fixture, type, async (api, base) => {
      const request = (name, input) => wirePost(base, name, input, type);
      const en = saved.sources.find(({ cv }) => cv.language === 'en');
      const receipt = await api.vacancyApplicationOpen({
        ...applicationInput,
        applicationSearchUrl: `https://hh.ru/search/vacancy?resume=${en.identity.hash}`,
      });
      assert.equal(receipt.resumeAliases.state, 'review');
      const application = { url: receipt.url, requestId: receipt.requestId };
      const { revision } = await api.vacancyTechnologyCatalog({
        browserSlot: 'jobs',
      });
      const input = { ...saved.input, revision, application };
      const unscoped = await request('technology-review', {
        ...input,
        application: undefined,
      });
      assert.equal(unscoped.status, 409);
      assert.equal(unscoped.value.code, 'jobs-busy');
      const { exportId, hash } = await saveFreshReviewExport(
        saved,
        en.identity.hash,
        en.cv
      );
      const differentExport = await request('technology-review', {
        ...input,
        exports: [input.exports[0], { exportId, hash }],
      });
      assert.equal(differentExport.status, 409);
      assert.equal(differentExport.value.code, 'jobs-technology-conflict');
      const draft = await request('technology-review', input);
      assert.equal(draft.status, 200, JSON.stringify(draft.value));
      const { review } = draft.value;
      assert.deepEqual(review.application, application);
      assert.equal(review.status, 'draft');
      assert.deepEqual(await request('technology-review', input), draft);
      const approval = {
        application,
        fingerprint: review.fingerprint,
        selected: ['ru:about'],
      };
      const wrong = await request('technology-review-save', {
        ...approval,
        application: { ...application, requestId: 'other-application' },
      });
      assert.equal(wrong.status, 409);
      const approved = await request('technology-review-save', approval);
      assert.equal(approved.status, 200, JSON.stringify(approved.value));
      assert.equal(
        approved.value.review.previousFingerprint,
        review.fingerprint
      );
      assert.deepEqual(
        await request('technology-review-save', approval),
        approved
      );
      const newDraft = await request('technology-review', input);
      assert.equal(newDraft.status, 200);
      assert.equal(newDraft.value.review.status, 'draft');
      assert.notEqual(newDraft.value.review.fingerprint, review.fingerprint);
      const archive = saved.rows.find(({ url }) => url?.endsWith('/124'));
      await saved.store.put({ ...archive, skills: [...archive.skills, 'Git'] });
      const stale = await request('technology-review-save', {
        ...approval,
        fingerprint: newDraft.value.review.fingerprint,
      });
      assert.equal(stale.status, 409);
      assert.equal(stale.value.code, 'jobs-technology-conflict');
      const rebuilt = await request('technology-review', input);
      assert.equal(rebuilt.status, 200);
      assert.notEqual(
        rebuilt.value.review.fingerprint,
        newDraft.value.review.fingerprint
      );
      assert.deepEqual(
        rebuilt.value.review.observed.filter(
          ({ spelling }) => spelling === 'Git'
        ),
        [{ canonical: 'Git', spelling: 'Git' }]
      );
      assert.equal(fixture.state.submitted, 0);
      assert.deepEqual(fixture.state.writes, []);
      const current = await api.vacancyApplicationStatus(application);
      await api.vacancyApplicationClose({
        ...application,
        browserSlot: current.browserSlot,
        revision: current.revision,
      });
      const afterClose = await request('technology-review-save', approval);
      assert.equal(afterClose.status, 409);
    });
  });
}

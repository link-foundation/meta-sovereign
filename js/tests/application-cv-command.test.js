import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { createVacancyCommands } from '../src/cli/vacancy-commands.js';
import { decodeWire } from '../src/transport/lino.js';
import {
  applicationFixture,
  applicationInput,
} from '../../experiments/issue-56/application-fixture.mjs';
import { cvPrepareFixture } from '../../experiments/issue-56/cv-prepare-fixture.mjs';
import { bilingualApplicationCv } from '../../experiments/issue-56/cv-technology-fixture.mjs';
import { technologyVacancies } from '../../experiments/issue-56/technology-fixture.mjs';
import { saveFreshReviewExport } from '../../experiments/issue-56/experience-review-fixture.mjs';

const afterOwnerSave = async (fixture, source) => {
  const savedAt = '2026-11-13T00:00:00.000Z';
  const { identity, cv } = source;
  await fixture.store.put({
    id: 'jobs-cv-snapshots:jobs',
    version: 1,
    browserSlot: 'jobs',
    snapshots: [
      {
        hash: identity.hash,
        sha256: identity.sha256,
        cv,
        savedAt,
        attemptId: randomUUID(),
        evidence: 'verified-owner-save-native-export',
      },
    ],
  });
  return {
    state: 'saved',
    ownerSave: {
      savedAt,
      proposalRetained: true,
      exports: [{ hash: identity.hash, sha256: identity.sha256 }],
    },
  };
};

test(
  'one foreground application can prepare, refresh and approve its exact bilingual review',
  { timeout: 5000 },
  async (t) => {
    const ownerSave = Promise.withResolvers();
    const cv = await cvPrepareFixture({
      sourceCv: bilingualApplicationCv,
      openEditor: ({ run }) => run({}),
      observeSave: async ({ update, signal }) => {
        await update({ state: 'awaiting-save' });
        signal.addEventListener('abort', ownerSave.resolve, { once: true });
        try {
          await ownerSave.promise;
        } finally {
          signal.removeEventListener('abort', ownerSave.resolve);
        }
        signal.throwIfAborted();
        return afterOwnerSave(cv, english);
      },
    });
    t.after(cv.close);
    cv.prepare(({ withPrepared }) => withPrepared({ raw: { kind: 'about' } }));
    const english = cv.review.sources.find(
      ({ identity }) => identity.language === 'en'
    );
    const application = applicationFixture({
      store: cv.store,
      application: { artifactRoot: cv.artifactRoot },
      vacancy: () => technologyVacancies()[0],
    });
    t.after(() => application.close());
    const reads = [];
    const readResumeExports = async ({ resumes, dedicated }, progress) => {
      assert(dedicated);
      await progress({ total: 2 });
      for (const { identity, cv: source } of cv.review.sources) {
        assert(resumes.includes(identity.hash));
        reads.push(identity.hash);
        await progress({
          result: await saveFreshReviewExport(cv, identity.hash, source),
        });
      }
    };
    const lines = [];
    const last = () => lines.at(-1);
    const input = async function* () {
      yield 'cv-review';
      const listed = last();
      assert.equal(listed.review?.fingerprint, cv.review.fingerprint);
      assert(listed.applicable.some(({ id }) => id === 'en:about'));
      yield 'cv-status unrelated';
      assert.equal(last().code, 'jobs-cv-conflict');
      yield `cv-prepare ${listed.review.fingerprint} en:about`;
      const { preparation } = last();
      assert.equal(preparation.state, 'awaiting-save');
      yield `cv-export-pair ${preparation.requestId}`;
      assert.equal(last().code, 'jobs-export-conflict');
      assert.equal(reads.length, 0);
      ownerSave.resolve();
      for (let attempt = 0; attempt < 20; attempt++) {
        yield `cv-status ${preparation.requestId}`;
        if (last().preparation.providerSaved) {
          break;
        }
        await delay(20);
      }
      assert(last().preparation.providerSaved);
      yield `cv-export-pair ${preparation.requestId}`;
      const exportId = last().requestId;
      assert(exportId);
      yield 'cv-export-stop unrelated';
      assert.equal(last().code, 'jobs-export-conflict');
      for (let attempt = 0; attempt < 30; attempt++) {
        yield `cv-export-status ${exportId}`;
        if (last().state !== 'running') {
          break;
        }
        await delay(20);
      }
      const rebuilt = last().reviewRefresh;
      assert.equal(rebuilt.state, 'rebuilt');
      yield `cv-approve ${exportId} ru:about`;
      assert.deepEqual(last().review.selected, ['ru:about']);
      assert.equal(last().review.previousFingerprint, rebuilt.fingerprint);
      yield 'status';
      assert(last().active);
      yield 'quit';
    };
    const actions = createVacancyCommands({
      ...application.serviceOptions,
      artifactRoot: cv.artifactRoot,
      cvPrepare: cv.cvPrepare,
      readResumeExports,
      openStore: async () => application.store,
      applicationInput: input,
    });
    assert.equal(
      await actions['vacancies-application'](
        {
          url: applicationInput.url,
          'request-id': applicationInput.requestId,
          'no-auto-select-resume-language': true,
          'application-search-url': `https://hh.ru/search/vacancy?resume=${english.identity.hash}`,
        },
        (line) => lines.push(decodeWire(line))
      ),
      0
    );
    assert.equal(reads.length, 2);
    assert.equal(application.state.entered, 0);
    assert.equal(application.state.submitted, 0);
    assert.equal(application.state.closed, 1);
  }
);

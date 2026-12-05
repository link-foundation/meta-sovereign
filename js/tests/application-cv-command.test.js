import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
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

for (const [batch, automaticRefresh] of [
  [false, false],
  [true, false],
  [false, true],
  [true, true],
]) {
  test(
    `a foreground ${batch ? 'paused batch' : 'application'} can prepare, ${automaticRefresh ? 'automatically refresh' : 'refresh'} and approve its exact bilingual review`,
    { timeout: 5000 },
    async (t) => {
      const ownerSave = Promise.withResolvers();
      let editorRuns = 0;
      const cv = await cvPrepareFixture({
        sourceCv: bilingualApplicationCv,
        openEditor: async ({ run }) => {
          editorRuns++;
          try {
            await run({});
          } finally {
            editorRuns--;
          }
        },
        observeSave: async ({ update, signal }) => {
          await update({ state: 'awaiting-save' });
          const stopped = Promise.withResolvers();
          signal.addEventListener('abort', stopped.resolve, { once: true });
          try {
            await Promise.race([ownerSave.promise, stopped.promise]);
          } finally {
            signal.removeEventListener('abort', stopped.resolve);
          }
          if (signal.aborted) {
            return { state: 'observation-stopped' };
          }
          return afterOwnerSave(cv, english);
        },
      });
      t.after(cv.close);
      cv.prepare(({ withPrepared }) =>
        withPrepared({ raw: { kind: 'about' } })
      );
      const english = cv.review.sources.find(
        ({ identity }) => identity.language === 'en'
      );
      const application = applicationFixture({
        store: cv.store,
        application: { artifactRoot: cv.artifactRoot },
        vacancy: () => technologyVacancies()[0],
      });
      t.after(() => application.close());
      if (batch) {
        const { enter } = application.state.page;
        Object.assign(application.state.page, {
          enter: null,
          submit: { ...enter, qa: 'vacancy-response-submit-popup' },
          scope: true,
        });
      }
      const reads = [];
      const readResumeExports = async ({ resumes, dedicated }, progress) => {
        assert(dedicated);
        assert.equal(editorRuns, 0);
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
        if (batch) {
          for (let attempt = 0; attempt < 30; attempt++) {
            yield 'status';
            if (last().application?.active) {
              break;
            }
            await delay(20);
          }
          assert(last().application?.active);
          yield 'cv-review';
          assert.equal(last().code, 'jobs-application-batch-command');
          yield 'pause';
          assert(last().batch?.paused);
        }
        yield 'cv-review';
        const listed = last();
        assert.equal(listed.review?.fingerprint, cv.review.fingerprint);
        assert(listed.applicable.some(({ id }) => id === 'en:about'));
        const [ru, en] = cv.review.sources.map(({ identity }) => identity);
        yield `cv-draft ${ru.exportId} ${ru.hash} ${en.exportId} ${en.hash}`;
        const drafted = last().review;
        assert.equal(drafted.status, 'draft');
        assert.equal(drafted.application.url, applicationInput.url);
        yield `cv-approve-draft ${drafted.fingerprint} en:about,ru:about`;
        assert.deepEqual(last().review.selected, ['en:about', 'ru:about']);
        const approved = last().review.fingerprint;
        yield 'cv-status unrelated';
        assert.equal(last().code, 'jobs-cv-conflict');
        const stoppedExport = automaticRefresh ? 'stopped-cv-pair' : null;
        yield `cv-observe-existing ${approved} en:about${stoppedExport ? ` --refresh=${stoppedExport}` : ''}`;
        assert.equal(last().preparation.state, 'awaiting-save');
        assert.equal(last().preparation.observeExisting, true);
        yield `cv-stop ${last().preparation.requestId}`;
        assert.equal(last().preparation.state, 'observation-stopped');
        if (stoppedExport) {
          yield `cv-export-status ${stoppedExport}`;
          assert.equal(last().code, 'jobs-export-conflict');
        }
        const exportId = 'application-cv-pair';
        yield `cv-prepare ${approved} en:about${automaticRefresh ? ` --refresh=${exportId}` : ''}`;
        const { preparation } = last();
        assert.equal(preparation.state, 'awaiting-save');
        assert.equal(
          preparation.refreshExportId,
          automaticRefresh ? exportId : undefined
        );
        yield `cv-export-pair ${preparation.requestId}`;
        assert.equal(last().code, 'jobs-export-conflict');
        assert.equal(reads.length, 0);
        ownerSave.resolve();
        for (let attempt = 0; attempt < 20; attempt++) {
          yield `cv-status ${preparation.requestId}`;
          if (
            last().preparation.providerSaved &&
            (!automaticRefresh ||
              last().preparation.refreshExport?.state === 'started')
          ) {
            break;
          }
          await delay(20);
        }
        assert(last().preparation.providerSaved);
        if (automaticRefresh) {
          assert.equal(last().preparation.refreshExport?.state, 'started');
        } else {
          yield `cv-export-pair ${preparation.requestId} ${exportId}`;
          assert.equal(last().requestId, exportId);
        }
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
        assert((batch ? last().application : last()).active);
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
      const args = {
        url: applicationInput.url,
        'request-id': applicationInput.requestId,
        'no-auto-select-resume-language': true,
        'application-search-url': `https://hh.ru/search/vacancy?resume=${english.identity.hash}`,
      };
      if (batch) {
        args['vacancies-file'] = join(cv.artifactRoot, 'vacancies.txt');
        await writeFile(args['vacancies-file'], args.url);
        args.supervised = true;
        args.confirm = 'send';
      }
      const operation = batch
        ? 'vacancies-application-batch'
        : 'vacancies-application';
      assert.equal(
        await actions[operation](args, (line) => lines.push(decodeWire(line))),
        0
      );
      assert.equal(reads.length, 2);
      assert.equal(application.state.entered, 0);
      assert.equal(application.state.submitted, 0);
      assert.equal(application.state.closed, 1);
    }
  );
}

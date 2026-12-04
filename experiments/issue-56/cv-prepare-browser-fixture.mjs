import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvPrepareFixture } from './cv-prepare-fixture.mjs';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { seedHhAboutExperience } from './cv-hh-about-fixture.mjs';
import { prepareNativeCvAbout } from '../../js/src/jobs/cv-prepare-browser.js';
import { verifyOwnerCvSave } from '../../js/src/jobs/cv-save-cycle.js';
import { experienceAutoOptions } from '../../js/src/cv/experience-auto-record.js';
import { newExperienceReview } from '../../js/src/cv/experience-review-record.js';
import {
  experienceReviewFixtureData,
  saveFreshReviewExport,
} from './experience-review-fixture.mjs';

import { nativeAboutFixture } from './native-about-fixture.mjs';
import { withHhAliasEditor } from '../../js/src/jobs/cv-experience-browser.js';

export const cvPrepareBrowserFixture = async (
  browser,
  {
    flush,
    reviewAbout,
    reviewQueue,
    refreshPair,
    managedEditor,
    automaticAliases,
    recoverOwnerAlias,
  } = {}
) => {
  const data = await cvPrepareFixture();
  const queue = reviewQueue && (await experienceReviewFixtureData(data));
  const change = data.review.report.changes.find(
    (row) => row.id === 'en:about'
  );
  let native;
  let app;
  let about;
  let acquisitionReads = 0;
  const pairReads = [];
  const editorConnections = { opened: 0, connected: 0 };
  try {
    if (managedEditor) {
      await mkdir(
        join(data.artifactRoot, 'browser-profiles', 'cv-aliases', 'cv-aliases'),
        {
          recursive: true,
        }
      );
    }
    native = await nativeAboutFixture(browser, {
      ...change,
      managed: managedEditor,
    });
    const { attach, counters, provider, open } = native;
    const ownerDraft = `${change.after}\nOwner reviewed this biography.`;
    if (recoverOwnerAlias) {
      await open({ about: change.before, initialOpen: true });
      await provider.waitForFunction(() => globalThis.fixtureHydrated);
      await provider.locator('textarea').fill(ownerDraft);
    }
    app = await vacancyBrowserFixture(browser, {
      ...((reviewAbout || queue) && {
        cv: {
          experience: {
            ...(queue && {
              read: (...args) => {
                acquisitionReads++;
                return queue.read(...args);
              },
            }),
            hhWorkplace: {
              browser: async ({ run, signal, sourceSlot, hash }) => {
                counters.sourceSlot = sourceSlot;
                const session = await attach();
                try {
                  const check = () => signal.throwIfAborted();
                  assertProviderHash(provider, hash);
                  return await run(session, check);
                } finally {
                  await session.detach();
                }
              },
              prepareAbout: (input) =>
                prepareNativeCvAbout({ ...input, settleMs: 100 }),
              verify: (input) =>
                verifyOwnerCvSave({
                  ...input,
                  pollMs: 50,
                  verificationMs: 1500,
                }),
            },
          },
        },
      }),
      exports: {
        service: ({ store }) => {
          if (flush) {
            store.flush = flush;
          }
          return {
            artifactRoot: data.artifactRoot,
            ...(automaticAliases && {
              cvAliasAudit: {
                browserSlot: 'jobs',
                everyMs: 250,
                prepareAliases: true,
              },
            }),
            ...(queue && {
              readResumeExports: async ({ resume, signal }, progress) => {
                const about = await provider.evaluate(
                  () => globalThis.fixtureSavedAbout
                );
                if (
                  resume !== queue.input.hash ||
                  about !== queue.source.profile.about
                ) {
                  throw new Error(
                    'The isolated provider did not save the queued biography.'
                  );
                }
                signal.throwIfAborted();
                const result = await saveFreshReviewExport(
                  { ...data, store },
                  resume,
                  { ...queue.cv, about }
                );
                await progress({ total: 1, result });
              },
            }),
            ...(refreshPair && {
              readResumeExports: async (
                { resumes, signal, formats },
                progress
              ) => {
                assert.deepEqual(
                  resumes,
                  data.review.sources.map(({ identity }) => identity.hash)
                );
                assert.deepEqual(formats, ['html']);
                pairReads.push([...resumes]);
                const snapshots = await store.get('jobs-cv-snapshots:jobs');
                await progress({ total: resumes.length });
                for (const { identity, cv } of data.review.sources) {
                  signal.throwIfAborted();
                  const saved = snapshots?.snapshots.find(
                    ({ hash }) => hash === identity.hash
                  );
                  const result = await saveFreshReviewExport(
                    { ...data, store },
                    identity.hash,
                    saved ? { ...cv, about: saved.cv.about } : cv
                  );
                  await progress({ result });
                }
              },
            }),
            cvPrepare: {
              ...native.cvPrepare,
              ...(managedEditor && {
                openEditor: (options) =>
                  withHhAliasEditor({
                    ...options,
                    storeDir: data.artifactRoot,
                    open: (...args) => {
                      editorConnections.opened++;
                      return attach(...args);
                    },
                    connect: (...args) => {
                      editorConnections.connected++;
                      return attach(...args);
                    },
                  }),
              }),
            },
            cvWatch: {
              attach,
              verification: { pollMs: 50, verificationMs: 1500 },
            },
          };
        },
      },
    });
    const originalExportId = 'export-after-owner-edits';
    if (recoverOwnerAlias) {
      const { requestId } = data.input;
      const startedAt = new Date().toISOString();
      await app.store.put({
        ...data.input,
        id: `jobs-cv-prepare:${requestId}`,
        version: 1,
        refreshExportId: originalExportId,
        observeSave: true,
        openEditor: true,
        state: 'awaiting-save',
        code: null,
        hash: data.review.sources.find(({ cv }) => cv.language === 'en')
          .identity.hash,
        language: 'en',
        providerSaved: false,
        startedAt,
        updatedAt: startedAt,
      });
      await app.store.put({ id: 'jobs-cv-prepare-latest:jobs', requestId });
    }
    for (const row of data.rows) {
      await app.store.put(row);
    }
    if (reviewAbout) {
      about = await seedHhAboutExperience({
        ...data,
        store: app.store,
      });
      await open({ about: about.before, hash: about.identity.hash });
    } else if (queue) {
      await open({ about: queue.cv.about, hash: queue.input.hash });
    }
    return {
      ...app,
      data,
      provider,
      change,
      counters,
      about,
      queue,
      open,
      acquisitionReads: () => acquisitionReads,
      exportReads: native.exportReads,
      pairReads,
      editorConnections,
      ...(recoverOwnerAlias && { originalExportId }),
      seedReviewAcquisition: async (autoRequestId) => {
        const requestId = 'recover-cv-acquisition';
        const row = newExperienceReview(
          requestId,
          autoRequestId
            ? { requestId, autoRequestId }
            : experienceAutoOptions({ ...queue.input, requestId }),
          randomBytes(16).toString('hex')
        );
        await app.store.put(row);
        return row;
      },
      close: async () => {
        await app.close();
        await native.close();
        await data.close();
      },
    };
  } catch (error) {
    await app?.close();
    await native?.close();
    await data.close();
    throw error;
  }
};

const assertProviderHash = (page, hash) => {
  if (new URL(page.url()).pathname !== `/resume/${hash}`) {
    throw new Error('The fixture browser is on a different resume.');
  }
};

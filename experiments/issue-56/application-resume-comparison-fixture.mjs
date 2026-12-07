import assert from 'node:assert/strict';
import { applicationNativeFixture } from './application-native-fixture.mjs';
import { nativeAboutFixture } from './native-about-fixture.mjs';
import { technologyCv, technologyFixture } from './technology-fixture.mjs';
import { withHhAliasEditor } from '../../js/src/jobs/cv-experience-browser.js';
import { cvPrepareFixture } from './cv-prepare-fixture.mjs';
import { bilingualApplicationCv } from './cv-technology-fixture.mjs';
import { saveFreshReviewExport } from './experience-review-fixture.mjs';

export const applicationResumeComparisonFixture = async (
  browser,
  {
    mixedRequirements = false,
    aliasDraft = false,
    managedEditor = false,
    bilingual = false,
    rebuildPair = false,
    workplaceAlias = false,
    cv,
  } = {}
) => {
  const saved = bilingual
    ? await cvPrepareFixture({ sourceCv: bilingualApplicationCv })
    : await technologyFixture({
        vacancies: [],
        cv: workplaceAlias
          ? {
              ...technologyCv(),
              about: 'I build reliable services.\n\nI write technical guides.',
            }
          : cv,
      });
  const source = bilingual
    ? saved.sources.find(({ cv }) => cv.language === 'en')
    : { identity: saved.receipt, cv: saved.cv };
  let native;
  const pairReads = [];
  try {
    if (aliasDraft) {
      native = await nativeAboutFixture(browser, {
        hash: source.identity.hash,
        before: source.cv.about,
        managed: managedEditor,
      });
    }
    const fixture = await applicationNativeFixture(browser, {
      store: saved.store,
      artifactRoot: saved.artifactRoot,
      readResumeExports: rebuildPair
        ? async ({ resumes, signal, formats, dedicated }, progress) => {
            assert.deepEqual(
              resumes,
              saved.review.sources.map(({ identity }) => identity.hash)
            );
            assert.deepEqual(formats, ['html']);
            assert.equal(dedicated, true);
            const snapshots = await saved.store.get('jobs-cv-snapshots:jobs');
            await progress({ total: resumes.length });
            for (const { identity, cv } of saved.review.sources) {
              signal.throwIfAborted();
              const verified = snapshots?.snapshots.find(
                ({ hash }) => hash === identity.hash
              );
              const result = await saveFreshReviewExport(
                saved,
                identity.hash,
                verified ? { ...cv, about: verified.cv.about } : cv
              );
              pairReads.push(identity.hash);
              await progress({ result });
            }
          }
        : undefined,
      cvPrepare: native && {
        ...native.cvPrepare,
        ...(managedEditor && {
          openEditor: (options) =>
            withHhAliasEditor({
              ...options,
              storeDir: saved.artifactRoot,
              open: native.attach,
            }),
        }),
      },
      description: mixedRequirements
        ? 'Requirements: PostgreSQL (Postgres) and React Native. Preferred: Docker.'
        : 'Requirements:\nPostgreSQL (Postgres) and React Native\nPreferred:\nDocker',
    });
    const close = fixture.close.bind(fixture);
    return {
      ...fixture,
      pairReads,
      beforeAbout: source.cv.about,
      ...(native && { native }),
      searchUrl: `https://hh.ru/search/vacancy?resume=${source.identity.hash}`,
      async close() {
        try {
          await close();
        } finally {
          try {
            await native?.close();
          } finally {
            await saved.close();
          }
        }
      },
    };
  } catch (error) {
    await native?.close();
    await saved.close();
    throw error;
  }
};

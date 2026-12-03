import { applicationNativeFixture } from './application-native-fixture.mjs';
import { nativeAboutFixture } from './native-about-fixture.mjs';
import { technologyFixture } from './technology-fixture.mjs';
import { withHhAliasEditor } from '../../js/src/jobs/cv-experience-browser.js';

export const applicationResumeComparisonFixture = async (
  browser,
  { mixedRequirements = false, aliasDraft = false, managedEditor = false } = {}
) => {
  const saved = await technologyFixture({ vacancies: [] });
  let native;
  try {
    if (aliasDraft) {
      native = await nativeAboutFixture(browser, {
        hash: saved.receipt.hash,
        before: saved.cv.about,
        managed: managedEditor,
      });
    }
    const fixture = await applicationNativeFixture(browser, {
      store: saved.store,
      artifactRoot: saved.artifactRoot,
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
      ...(native && { native }),
      searchUrl: `https://hh.ru/search/vacancy?resume=${saved.receipt.hash}`,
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

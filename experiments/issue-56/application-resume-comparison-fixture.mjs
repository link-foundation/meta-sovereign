import { applicationNativeFixture } from './application-native-fixture.mjs';
import { technologyFixture } from './technology-fixture.mjs';

export const applicationResumeComparisonFixture = async (
  browser,
  { mixedRequirements = false } = {}
) => {
  const saved = await technologyFixture({ vacancies: [] });
  try {
    const fixture = await applicationNativeFixture(browser, {
      store: saved.store,
      artifactRoot: saved.artifactRoot,
      description: mixedRequirements
        ? 'Requirements: PostgreSQL (Postgres) and React Native. Preferred: Docker.'
        : 'Requirements:\nPostgreSQL (Postgres) and React Native\nPreferred:\nDocker',
    });
    const close = fixture.close.bind(fixture);
    return {
      ...fixture,
      searchUrl: `https://hh.ru/search/vacancy?resume=${saved.receipt.hash}`,
      async close() {
        try {
          await close();
        } finally {
          await saved.close();
        }
      },
    };
  } catch (error) {
    await saved.close();
    throw error;
  }
};

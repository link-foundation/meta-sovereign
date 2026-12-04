import { vacancyCacheRows } from '../../js/src/assignments/vacancy-archive.js';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { serveNativeMcpFixture } from './application-native-mcp-server.mjs';
import {
  cvWithPostgresAlias,
  seedPostgresCatalogAlias,
} from './technology-fixture.mjs';

const aliasDraft = process.argv.includes('--alias-draft');
const existingAlias = process.argv.includes('--existing-alias');
const initialBilingual = process.argv.includes('--initial-bilingual');
let fixture;
await serveNativeMcpFixture(
  async (browser) =>
    (fixture = await applicationResumeComparisonFixture(browser, {
      mixedRequirements: process.argv.includes('--mixed-requirements'),
      aliasDraft,
      workplaceAlias: process.argv.includes('--workplace-alias'),
      managedEditor: process.argv.includes('--managed-editor'),
      bilingual: initialBilingual || process.argv.includes('--bilingual'),
      rebuildPair: process.argv.includes('--rebuild'),
      cv: existingAlias ? cvWithPostgresAlias() : undefined,
    })),
  async (req) => {
    if (!aliasDraft) {
      return { searchUrl: fixture.searchUrl };
    }
    const { native } = fixture;
    if (req.method === 'POST' && req.url === '/owner-save') {
      await native.provider
        .locator('[data-qa="resume-partial-edit-save"]')
        .click({ timeout: 5000 });
    }
    if (req.method === 'POST' && req.url === '/record-vacancy-spelling') {
      const vacancy = (await vacancyCacheRows(fixture.store)).find(({ url }) =>
        url.endsWith('/124')
      );
      if (vacancy && !vacancy.skills.includes('Git')) {
        await fixture.store.put({
          ...vacancy,
          skills: [...vacancy.skills, 'Git'],
        });
      }
    }
    return {
      searchUrl: fixture.searchUrl,
      nativeSaves:
        (await native.provider.evaluate(() => globalThis.fixtureSaves)) ?? 0,
      exportReads: native.exportReads(),
      pairedExports: fixture.pairReads.length,
      attached: native.counters.attached,
      detached: native.counters.detached,
    };
  },
  async ({ store }) => {
    if (existingAlias) {
      await seedPostgresCatalogAlias(store);
    }
    if (initialBilingual) {
      await store.delete('jobs-cv-technology-review:jobs');
    }
  }
);

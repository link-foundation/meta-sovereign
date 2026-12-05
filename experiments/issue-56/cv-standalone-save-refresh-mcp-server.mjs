import { cvPrepareBrowserFixture } from './cv-prepare-browser-fixture.mjs';
import { serveNativeMcpFixture } from './application-native-mcp-server.mjs';

const ownerAbout = 'The owner verified this revised biography.';
let fixture;
await serveNativeMcpFixture(
  async (browser) => {
    fixture = await cvPrepareBrowserFixture(browser, {
      refreshPair: true,
      managedEditor: true,
      automaticAliases: process.argv.includes('--automatic-aliases'),
    });
    return fixture;
  },
  async (req) => {
    const { provider, counters, pairReads, runtimeStore } = fixture;
    if (req.method === 'POST' && req.url === '/owner-save') {
      await provider.locator('textarea').fill(ownerAbout);
      await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    }
    const saves = provider
      ? await provider.evaluate(() => globalThis.fixtureSaves)
      : 0;
    const { review } = await runtimeStore.get('jobs-cv-technology-review:jobs');
    return {
      saves,
      pairedExports: pairReads.length,
      attached: counters.attached,
      detached: counters.detached,
      status: review.status,
      selected: review.selected.length,
      ownerTextRetained:
        review.sources.find(({ cv }) => cv.language === 'en').cv.about ===
        ownerAbout,
    };
  }
);

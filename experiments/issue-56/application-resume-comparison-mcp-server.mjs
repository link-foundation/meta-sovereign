import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { serveNativeMcpFixture } from './application-native-mcp-server.mjs';

let fixture;
await serveNativeMcpFixture(
  async (browser) =>
    (fixture = await applicationResumeComparisonFixture(browser, {
      mixedRequirements: process.argv.includes('--mixed-requirements'),
    })),
  () => ({ searchUrl: fixture.searchUrl })
);

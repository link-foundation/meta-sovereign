import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { serveNativeMcpFixture } from './application-native-mcp-server.mjs';

let fixture;
await serveNativeMcpFixture(
  async (browser) =>
    (fixture = await applicationResumeComparisonFixture(browser)),
  () => ({ searchUrl: fixture.searchUrl })
);

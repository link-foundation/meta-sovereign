import { technologyFixture } from './technology-fixture.mjs';
import { requirementFixture } from './vacancy-requirements-fixture.mjs';
import { startCvReviewMcpFixture } from './cv-review-mcp-fixture.mjs';

const fixture = await (process.argv.includes('--requirements')
  ? requirementFixture()
  : technologyFixture());
await startCvReviewMcpFixture(fixture, {
  recordId: 'jobs-technology-analysis:jobs',
  counter: 'analyses',
});

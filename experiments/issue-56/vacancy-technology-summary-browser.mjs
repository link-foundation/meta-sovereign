import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTechnologySummary } from '../../js/tests/helpers/e2e-vacancy-technology-summary.mjs';

await runBrowserScenarios('vacancy-technology-summary', [
  (browser) =>
    verifyTechnologySummary(browser, {
      screenshots: 'docs/screenshots/issue-56-vacancy-technology-summary',
    }),
]);

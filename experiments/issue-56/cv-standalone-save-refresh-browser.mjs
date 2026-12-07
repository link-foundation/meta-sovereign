import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyStandaloneCvSaveRefresh } from '../../js/tests/helpers/e2e-cv-standalone-save-refresh.mjs';

await runBrowserScenarios('cv-standalone-save-refresh', [
  (browser) =>
    verifyStandaloneCvSaveRefresh(browser, {
      before: process.argv.includes('--before'),
      screenshots: 'docs/screenshots/issue-56-cv-standalone-save-refresh',
    }),
]);

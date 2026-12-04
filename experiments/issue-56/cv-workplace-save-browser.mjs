import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvWorkplaceFieldsSave } from '../../js/tests/helpers/e2e-cv-workplace-fields.mjs';

await runBrowserScenarios('cv-workplace-save', [
  (browser) =>
    verifyCvWorkplaceFieldsSave(browser, {
      before: process.argv.includes('--before'),
      screenshots: 'docs/screenshots/issue-56-cv-workplace-save',
    }),
]);

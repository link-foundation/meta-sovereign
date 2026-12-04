import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvWorkplaceFieldsSave } from '../../js/tests/helpers/e2e-cv-workplace-fields.mjs';

const queue = process.argv.includes('--queue');
await runBrowserScenarios('cv-workplace-save', [
  (browser) =>
    verifyCvWorkplaceFieldsSave(browser, {
      before: process.argv.includes('--before'),
      queue,
      screenshots: queue
        ? 'docs/screenshots/issue-56-cv-workplace-queue'
        : 'docs/screenshots/issue-56-cv-workplace-save',
    }),
]);

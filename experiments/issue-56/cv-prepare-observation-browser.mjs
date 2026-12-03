import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvPreparationObservation } from '../../js/tests/helpers/e2e-cv-prepare-observation.mjs';

const before = process.argv.includes('--before');
const dedicated = process.argv.includes('--dedicated');
await runBrowserScenarios('cv-prepare-observation', [
  (browser) =>
    verifyCvPreparationObservation(browser, {
      before,
      managedEditor: dedicated && !before,
      ...(process.argv.includes('--refresh')
        ? {
            freshnessBefore: process.argv.includes('--previous-bundle'),
            reviewScreenshots: 'docs/screenshots/issue-56-cv-refresh-review',
          }
        : {
            screenshots: dedicated
              ? 'docs/screenshots/issue-56-cv-bilingual-editor'
              : 'docs/screenshots/issue-56-cv-observe-save',
          }),
    }),
]);

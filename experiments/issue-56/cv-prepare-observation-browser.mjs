import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvPreparationObservation } from '../../js/tests/helpers/e2e-cv-prepare-observation.mjs';

const before = process.argv.includes('--before');
await runBrowserScenarios('cv-prepare-observation', [
  (browser) =>
    verifyCvPreparationObservation(browser, {
      before,
      screenshots: 'docs/screenshots/issue-56-cv-observe-save',
    }),
]);

import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyVacancyRequirements } from '../../js/tests/helpers/e2e-vacancy-requirements.mjs';

const screenshot = process.argv[2];
const before = process.argv.includes('--before');
await runBrowserScenarios('vacancy-requirements', [
  (browser) => verifyVacancyRequirements(browser, { screenshot, before }),
]);

import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvCreatedWorkplaceButtons } from './helpers/e2e-cv-created-workplace-buttons.mjs';

await runBrowserScenarios('cv-created-workplace-buttons', [
  verifyCvCreatedWorkplaceButtons,
]);

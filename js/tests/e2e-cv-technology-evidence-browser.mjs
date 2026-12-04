import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvTechnologyEvidence } from './helpers/e2e-cv-technologies.mjs';

await runBrowserScenarios('cv-technology-evidence', [
  verifyCvTechnologyEvidence,
]);

import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvLinkedinExperience } from './helpers/e2e-cv-linkedin-experience.mjs';

await runBrowserScenarios('cv-linkedin-experience', [
  verifyCvLinkedinExperience,
]);

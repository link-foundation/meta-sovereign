import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyVacancyTechnologies } from './helpers/e2e-vacancy-technologies.mjs';
import { verifyVacancyRequirements } from './helpers/e2e-vacancy-requirements.mjs';

await runBrowserScenarios('vacancy-technologies', [
  verifyVacancyTechnologies,
  verifyVacancyRequirements,
]);

import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvExperiencePlans } from './helpers/e2e-cv-experience-plan.mjs';
import { verifyCvExperienceAuto } from './helpers/e2e-cv-experience-auto.mjs';
import { verifyCvExperienceReview } from './helpers/e2e-cv-experience-review.mjs';

await runBrowserScenarios('cv-experience-preparation', [
  verifyCvExperiencePlans,
  verifyCvExperienceAuto,
  verifyCvExperienceReview,
]);

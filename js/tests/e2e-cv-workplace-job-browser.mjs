import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvWorkplaceFollowup } from './helpers/e2e-cv-workplace-followup.mjs';
import { verifyCvWorkplaceExperience } from './helpers/e2e-cv-workplace-experience.mjs';
import { verifyHhWorkplaceJob } from './helpers/e2e-cv-hh-workplace-job.mjs';

await runBrowserScenarios('cv-workplace-job', [
  verifyCvWorkplaceFollowup,
  verifyCvWorkplaceExperience,
  verifyHhWorkplaceJob,
]);

import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyHhAboutJob } from './helpers/e2e-cv-hh-about-job.mjs';
import {
  verifyCvLinkedinAbout,
  verifyCvLinkedinAddAbout,
} from './helpers/e2e-cv-linkedin-about.mjs';
import { verifyCvFormalReports } from './helpers/e2e-cv-formal-report.mjs';

await runBrowserScenarios('cv-about-and-reports', [
  verifyHhAboutJob,
  verifyCvLinkedinAbout,
  verifyCvLinkedinAddAbout,
  verifyCvFormalReports,
]);

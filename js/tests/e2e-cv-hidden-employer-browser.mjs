import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvHiddenEmployer } from './helpers/e2e-cv-hidden-employer.mjs';

await runBrowserScenarios('cv-hidden-employer', [verifyCvHiddenEmployer]);

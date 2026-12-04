import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvWorkplaceFieldsSave } from './helpers/e2e-cv-workplace-fields.mjs';

await runBrowserScenarios('cv-workplace-save', [verifyCvWorkplaceFieldsSave]);

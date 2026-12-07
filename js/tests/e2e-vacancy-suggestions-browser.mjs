import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifySuggestedApplicationBatch } from '../../experiments/issue-56/suggested-application-browser.mjs';

await runBrowserScenarios('vacancy-suggestions', [
  verifySuggestedApplicationBatch,
]);

import { verifyApplicationBilingualDraft } from '../../experiments/issue-56/application-bilingual-draft-browser.mjs';
import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';

await runBrowserScenarios('application-bilingual-draft', [
  verifyApplicationBilingualDraft,
]);

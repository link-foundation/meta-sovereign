import { verifyApplicationBilingualSaveRefresh } from '../../experiments/issue-56/application-bilingual-editor-browser.mjs';
import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';

await runBrowserScenarios('application-bilingual-save-refresh', [
  verifyApplicationBilingualSaveRefresh,
]);

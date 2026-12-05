import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyAutomaticStandaloneAlias,
  verifyAutomaticStandaloneAliasStop,
  verifyOwnerAliasObserverRecovery,
  verifyStandaloneCvSaveRefresh,
} from './helpers/e2e-cv-standalone-save-refresh.mjs';

await runBrowserScenarios('cv-standalone-save-refresh', [
  verifyStandaloneCvSaveRefresh,
  verifyAutomaticStandaloneAlias,
  verifyAutomaticStandaloneAliasStop,
  verifyOwnerAliasObserverRecovery,
]);

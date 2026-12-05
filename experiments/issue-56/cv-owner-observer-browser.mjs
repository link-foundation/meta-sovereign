import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyAutomaticStandaloneAlias } from '../../js/tests/helpers/e2e-cv-standalone-save-refresh.mjs';

await runBrowserScenarios('cv-owner-observer', [
  function verifyOwnerAliasObserverRecovery(browser) {
    return verifyAutomaticStandaloneAlias(browser, {
      recoverOwnerAlias: true,
      screenshot: process.env.CV_OWNER_OBSERVER_SCREENSHOT,
      before: process.argv.includes('--before'),
    });
  },
]);

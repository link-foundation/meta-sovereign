import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyNativeApplicationResumeComparison } from '../../js/tests/helpers/e2e-application-resume-comparison.mjs';

await runBrowserScenarios('application-resume-aliases', [
  (browser) =>
    verifyNativeApplicationResumeComparison(browser, {
      beforeAliases: true,
      screenshots: process.argv[2],
    }),
  (browser) =>
    verifyNativeApplicationResumeComparison(browser, {
      screenshots: process.argv[2],
    }),
]);

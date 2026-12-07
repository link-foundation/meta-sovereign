import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTemplatePhoneGuards } from '../../js/tests/helpers/e2e-question-templates.mjs';

await runBrowserScenarios('question-template-phone', [
  (browser) =>
    verifyTemplatePhoneGuards(browser, {
      screenshots: process.env.PHONE_REVIEW_SCREENSHOTS,
      before: process.argv.includes('--before'),
    }),
]);

import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTemplateSmsGuards } from '../../js/tests/helpers/e2e-question-templates.mjs';

await runBrowserScenarios('question-template-sms', [
  (browser) =>
    verifyTemplateSmsGuards(browser, {
      screenshots: 'docs/screenshots/issue-56-template-sms-guard',
      before: process.argv.includes('--before'),
    }),
]);

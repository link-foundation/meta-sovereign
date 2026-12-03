import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTemplateContactGuards } from '../../js/tests/helpers/e2e-question-templates.mjs';

await runBrowserScenarios('question-template-contact', [
  (browser) =>
    verifyTemplateContactGuards(browser, {
      screenshots: 'docs/screenshots/issue-56-template-contact-guard',
      before: process.argv.includes('--before'),
    }),
]);

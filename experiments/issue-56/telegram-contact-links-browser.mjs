import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyApiQuestionContact } from '../../js/tests/helpers/e2e-question-api-links.mjs';

await runBrowserScenarios('telegram-contact-links', [
  (browser) =>
    verifyApiQuestionContact(browser, {
      screenshots: process.argv.includes('--screenshots')
        ? 'docs/screenshots/issue-56-telegram-contact-links'
        : undefined,
      before: process.argv.includes('--before'),
    }),
]);

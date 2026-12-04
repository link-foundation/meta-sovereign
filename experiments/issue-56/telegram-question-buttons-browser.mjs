import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyTelegramQuestionButtons } from '../../js/tests/helpers/e2e-question-api-links.mjs';

await runBrowserScenarios('telegram-question-buttons', [
  (browser) =>
    verifyTelegramQuestionButtons(browser, {
      screenshots: process.argv.includes('--screenshots')
        ? 'docs/screenshots/issue-56-telegram-question-buttons'
        : undefined,
      before: process.argv.includes('--before'),
    }),
]);

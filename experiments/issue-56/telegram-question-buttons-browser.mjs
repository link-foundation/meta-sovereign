import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyTelegramQuestionButtons,
  verifyTelegramRichLinks,
} from '../../js/tests/helpers/e2e-question-api-links.mjs';

const rich = process.argv.includes('--rich');
const group = rich ? 'telegram-rich-questions' : 'telegram-question-buttons';
const verify = rich ? verifyTelegramRichLinks : verifyTelegramQuestionButtons;
await runBrowserScenarios(group, [
  (browser) =>
    verify(browser, {
      screenshots: process.argv.includes('--screenshots')
        ? `docs/screenshots/issue-56-${group}`
        : undefined,
      before: process.argv.includes('--before'),
    }),
]);

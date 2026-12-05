import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  questionWhatsappSelectionServer,
  verifyWhatsappSelection,
} from '../../js/tests/helpers/e2e-question-whatsapp-links.mjs';
import { serveQuestionLinkFixture } from './question-api-links-server.mjs';

if (process.argv.includes('--serve-selection')) {
  serveQuestionLinkFixture(await questionWhatsappSelectionServer());
} else {
  await runBrowserScenarios('question-whatsapp-selection', [
    (browser) =>
      verifyWhatsappSelection(browser, {
        before: process.argv.includes('--before'),
        screenshots: process.env.QUESTION_SCREENSHOT_DIR,
      }),
  ]);
}

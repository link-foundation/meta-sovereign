import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  questionWhatsappLinksServer,
  verifyWhatsappContactLinks,
  verifyWhatsappQuestionLinks,
} from '../../js/tests/helpers/e2e-question-whatsapp-links.mjs';
import { serveQuestionLinkFixture } from './question-api-links-server.mjs';

const contact = process.argv.includes('--contact');
if (process.argv.includes('--whatsapp')) {
  serveQuestionLinkFixture(await questionWhatsappLinksServer({ contact }));
} else {
  const verify = contact
    ? verifyWhatsappContactLinks
    : verifyWhatsappQuestionLinks;
  await runBrowserScenarios('question-whatsapp-links', [
    (browser) =>
      verify(browser, {
        screenshots: process.env.QUESTION_SCREENSHOT_DIR,
        before: process.argv.includes('--before'),
      }),
  ]);
}

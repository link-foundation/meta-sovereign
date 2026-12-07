import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyStoredQuestionLinks } from '../../js/tests/helpers/e2e-stored-question-links.mjs';
import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';
import {
  automation,
  seedLinkedinQuestionStore,
  target,
} from './question-linkedin-links-fixture.mjs';

const fixtureFactory = () => questionApiLinksServer(seedLinkedinQuestionStore);
export const verifyLinkedinQuestionLinks = (browser) =>
  verifyStoredQuestionLinks(browser, {
    fixtureFactory,
    automation: automation.id,
    target,
    screenshots: process.env.QUESTION_SCREENSHOT_DIR,
    before: process.argv.includes('--before'),
  });

if (process.argv[1]?.endsWith('question-linkedin-links-browser.mjs')) {
  if (process.argv.includes('--fixture')) {
    serveQuestionLinkFixture(await fixtureFactory());
  } else {
    await runBrowserScenarios('question-linkedin-links', [
      verifyLinkedinQuestionLinks,
    ]);
  }
}

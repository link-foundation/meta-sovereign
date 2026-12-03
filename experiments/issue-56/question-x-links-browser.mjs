import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyStoredQuestionLinks } from '../../js/tests/helpers/e2e-stored-question-links.mjs';
import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';
import {
  automation,
  seedXQuestionStore,
  url,
} from './question-x-links-fixture.mjs';

const fixtureFactory = () => questionApiLinksServer(seedXQuestionStore);

export const verifyXQuestionLinks = (browser) =>
  verifyStoredQuestionLinks(browser, {
    fixtureFactory,
    automation: automation.id,
    target: url,
    screenshots: process.env.QUESTION_SCREENSHOT_DIR,
    before: process.argv.includes('--before'),
  });

if (process.argv[1]?.endsWith('question-x-links-browser.mjs')) {
  if (process.argv.includes('--fixture')) {
    serveQuestionLinkFixture(await fixtureFactory());
  } else {
    await runBrowserScenarios('question-x-links', [verifyXQuestionLinks]);
  }
}

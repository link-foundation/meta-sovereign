import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyStoredQuestionLinks } from '../../js/tests/helpers/e2e-stored-question-links.mjs';
import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';
import {
  automation,
  seedHhAssessmentStore,
  url,
} from './question-hh-assessment-fixture.mjs';

const fixtureFactory = () => questionApiLinksServer(seedHhAssessmentStore);

if (process.argv.includes('--fixture')) {
  serveQuestionLinkFixture(await fixtureFactory());
} else {
  await runBrowserScenarios('question-hh-assessment', [
    (browser) =>
      verifyStoredQuestionLinks(browser, {
        fixtureFactory,
        automation: automation.id,
        target: url,
        screenshots: process.env.QUESTION_SCREENSHOT_DIR,
        before: process.argv.includes('--before'),
      }),
  ]);
}

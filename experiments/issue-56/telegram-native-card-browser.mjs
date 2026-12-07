import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyStoredQuestionLinks } from '../../js/tests/helpers/e2e-stored-question-links.mjs';
import { apiLinkAutomation } from './question-api-links-fixture.mjs';
import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';
import {
  seedTelegramCardStore,
  telegramCardTargets,
} from './question-telegram-card-fixture.mjs';

const fixtureFactory = () => questionApiLinksServer(seedTelegramCardStore);
if (process.argv.includes('--standalone')) {
  serveQuestionLinkFixture(await fixtureFactory());
} else {
  await runBrowserScenarios('telegram-native-card', [
    (browser) =>
      verifyStoredQuestionLinks(browser, {
        fixtureFactory,
        automation: apiLinkAutomation.id,
        targets: telegramCardTargets,
        before: process.argv.includes('--before'),
        beforeMissingDraft: true,
        screenshots: process.argv.includes('--screenshots')
          ? 'docs/screenshots/issue-56-telegram-native-card'
          : undefined,
      }),
  ]);
}

import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyProviderChoices } from './helpers/e2e-provider-choices.mjs';
import { verifyHhChoices } from './helpers/e2e-hh-choices.mjs';
import { verifyChoiceVisibility } from './helpers/e2e-choice-visibility.mjs';
import { verifyEmailQuestionLinks } from './helpers/e2e-question-email-links.mjs';
import {
  verifyHhAssignmentVacancyWatch,
  verifyHhLiveCapture,
} from './helpers/e2e-hh-live-capture.mjs';
import { verifyHhAssignmentVacancyCapture } from './helpers/e2e-hh-assignment-vacancy.mjs';
import { verifyHhManualChat } from './helpers/e2e-hh-manual-send.mjs';
import { verifyXQuestionLinks } from '../../experiments/issue-56/question-x-links-browser.mjs';
import { verifyLinkedinQuestionLinks } from '../../experiments/issue-56/question-linkedin-links-browser.mjs';
import { verifyPublicXChat } from '../../experiments/issue-56/x-public-chat-browser.mjs';

await runBrowserScenarios('question-providers', [
  verifyProviderChoices,
  verifyHhChoices,
  verifyHhManualChat,
  verifyHhLiveCapture,
  verifyHhAssignmentVacancyCapture,
  verifyHhAssignmentVacancyWatch,
  verifyChoiceVisibility,
  verifyEmailQuestionLinks,
  verifyXQuestionLinks,
  verifyLinkedinQuestionLinks,
  verifyPublicXChat,
]);

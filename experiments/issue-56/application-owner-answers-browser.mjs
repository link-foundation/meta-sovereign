import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyFullFormOwnerAnswers,
  verifyPopupOwnerAnswers,
  verifyTestModeOwnerAnswers,
} from '../../js/tests/helpers/e2e-application-owner-answers.mjs';

await runBrowserScenarios('application-owner-answers', [
  verifyFullFormOwnerAnswers,
  verifyPopupOwnerAnswers,
  verifyTestModeOwnerAnswers,
]);

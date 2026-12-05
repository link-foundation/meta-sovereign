import { verifyNativeRejectionSweep } from '../../experiments/issue-56/unread-rejection-sweep.mjs';
import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyUnreadNoticeControls } from './helpers/e2e-unread-notice-controls.mjs';

await runBrowserScenarios(
  'question-unread-notices',
  [verifyNativeRejectionSweep, verifyUnreadNoticeControls],
  { nativeFocus: true }
);

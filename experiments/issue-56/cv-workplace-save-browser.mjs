import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyCvWorkplaceFieldsSave,
  verifyCvWorkplaceQueueOpenDraft,
  verifyCvWorkplacePairOrder,
} from '../../js/tests/helpers/e2e-cv-workplace-fields.mjs';

const withdrawOnly = process.argv.includes('--withdraw');
const ordered = withdrawOnly || process.argv.includes('--ordered');
const priority = process.argv.includes('--alias-priority');
const queue = ordered || priority || process.argv.includes('--queue');
const open = process.argv.includes('--open');
const pair = process.argv.includes('--pair');
const queueActionsScreenshot =
  process.env.CV_WORKPLACE_QUEUE_ACTIONS_SCREENSHOT;
const verify = pair
  ? verifyCvWorkplacePairOrder
  : open
    ? verifyCvWorkplaceQueueOpenDraft
    : verifyCvWorkplaceFieldsSave;
await runBrowserScenarios('cv-workplace-save', [
  (browser) =>
    verify(browser, {
      before: process.argv.includes('--before'),
      queue,
      ordered,
      priority,
      withdrawOnly,
      queueActionsScreenshot,
      screenshots: queueActionsScreenshot
        ? undefined
        : withdrawOnly
          ? 'docs/screenshots/issue-56-cv-workplace-queue-withdrawal'
          : pair
            ? 'docs/screenshots/issue-56-cv-workplace-queue-pair'
            : open
              ? 'docs/screenshots/issue-56-cv-workplace-queue-open'
              : priority
                ? 'docs/screenshots/issue-56-cv-workplace-queue-priority'
                : ordered
                  ? 'docs/screenshots/issue-56-cv-workplace-queue-order'
                  : queue
                    ? 'docs/screenshots/issue-56-cv-workplace-queue'
                    : 'docs/screenshots/issue-56-cv-workplace-save',
    }),
]);

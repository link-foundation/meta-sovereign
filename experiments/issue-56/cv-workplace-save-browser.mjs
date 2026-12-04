import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyCvWorkplaceFieldsSave,
  verifyCvWorkplaceQueueOpenDraft,
} from '../../js/tests/helpers/e2e-cv-workplace-fields.mjs';

const queue = process.argv.includes('--queue');
const open = process.argv.includes('--open');
await runBrowserScenarios('cv-workplace-save', [
  (browser) =>
    (open ? verifyCvWorkplaceQueueOpenDraft : verifyCvWorkplaceFieldsSave)(
      browser,
      {
        before: process.argv.includes('--before'),
        queue,
        screenshots: open
          ? 'docs/screenshots/issue-56-cv-workplace-queue-open'
          : queue
            ? 'docs/screenshots/issue-56-cv-workplace-queue'
            : 'docs/screenshots/issue-56-cv-workplace-save',
      }
    ),
]);

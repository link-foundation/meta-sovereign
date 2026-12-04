import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyCvWorkplaceFieldsSave,
  verifyCvWorkplaceQueueOpenDraft,
} from '../../js/tests/helpers/e2e-cv-workplace-fields.mjs';

const ordered = process.argv.includes('--ordered');
const queue = ordered || process.argv.includes('--queue');
const open = process.argv.includes('--open');
await runBrowserScenarios('cv-workplace-save', [
  (browser) =>
    (open ? verifyCvWorkplaceQueueOpenDraft : verifyCvWorkplaceFieldsSave)(
      browser,
      {
        before: process.argv.includes('--before'),
        queue,
        ordered,
        screenshots: open
          ? 'docs/screenshots/issue-56-cv-workplace-queue-open'
          : ordered
            ? 'docs/screenshots/issue-56-cv-workplace-queue-order'
            : queue
              ? 'docs/screenshots/issue-56-cv-workplace-queue'
              : 'docs/screenshots/issue-56-cv-workplace-save',
      }
    ),
]);

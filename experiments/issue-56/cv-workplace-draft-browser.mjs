import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyCvDedicatedDraftProtection,
  verifyCvWorkplaceDraftProtection,
} from '../../js/tests/helpers/e2e-cv-workplace-draft.mjs';
import { verifyCvWorkplaceOpening } from '../../js/tests/helpers/e2e-cv-workplace-open.mjs';

await runBrowserScenarios(
  'cv-workplace-draft',
  process.argv.includes('--dedicated')
    ? [verifyCvDedicatedDraftProtection]
    : [
        function verifyContactDraft(browser) {
          return verifyCvWorkplaceDraftProtection(browser, {
            before: process.argv.includes('--before'),
            screenshots: process.env.CV_WORKPLACE_DRAFT_SCREENSHOTS,
          });
        },
        ...(process.argv.includes('--existing-controls')
          ? [verifyCvWorkplaceOpening]
          : []),
      ]
);

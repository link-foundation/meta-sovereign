import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvTechnologyEvidence } from '../../js/tests/helpers/e2e-cv-technologies.mjs';

await runBrowserScenarios('cv-technology-evidence', [
  (browser) =>
    verifyCvTechnologyEvidence(browser, {
      before: process.argv.includes('--before'),
      workplaceScreenshot: process.env.CV_WORKPLACE_EVIDENCE_SCREENSHOT,
      screenshots: process.env.CV_WORKPLACE_EVIDENCE_SCREENSHOT
        ? undefined
        : 'docs/screenshots/issue-56-cv-technology-evidence',
    }),
]);

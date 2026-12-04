import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  verifyDedicatedResumeDraft,
  verifyDedicatedResumePair,
} from '../../js/tests/helpers/e2e-dedicated-resume-export.mjs';

const only = ['list', 'first'].find((stage) =>
  process.argv.includes(`--${stage}`)
);
const verifyDraft = (browser) =>
  verifyDedicatedResumeDraft(browser, {
    only,
    screenshots: process.env.ISSUE56_SCREENSHOTS,
  });

await runBrowserScenarios('dedicated-resume-export', [
  ...(process.argv.includes('--control')
    ? [verifyDedicatedResumePair]
    : [verifyDraft]),
]);

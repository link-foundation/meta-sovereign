import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyResumeExports } from './helpers/e2e-resume-exports.mjs';
import { verifyResumeAboutEvidence } from './helpers/e2e-resume-about.mjs';
import {
  verifyDedicatedResumeDraft,
  verifyRetainedResumeExportDraft,
} from './helpers/e2e-dedicated-resume-export.mjs';
import { verifyRetainedResumeDraft } from './helpers/e2e-retained-resume-draft.mjs';

await runBrowserScenarios('resume-exports', [
  verifyResumeAboutEvidence,
  verifyResumeExports,
  verifyDedicatedResumeDraft,
  verifyRetainedResumeExportDraft,
  verifyRetainedResumeDraft,
]);

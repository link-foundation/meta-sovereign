import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyNativeApplicationRecruiterDraft,
  verifyNativeApplicationRecruiterLearning,
} from './helpers/e2e-application-recruiter-panel.mjs';

await runBrowserScenarios('job-application-recruiter-draft', [
  verifyNativeApplicationRecruiterLearning,
  verifyNativeApplicationRecruiterDraft,
]);

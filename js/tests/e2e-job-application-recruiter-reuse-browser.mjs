import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyNativeApplicationRecruiterExact,
  verifyNativeApplicationRecruiterReuse,
} from './helpers/e2e-application-recruiter-panel.mjs';

await runBrowserScenarios('job-application-recruiter-reuse', [
  verifyNativeApplicationRecruiterExact,
  verifyNativeApplicationRecruiterReuse,
]);

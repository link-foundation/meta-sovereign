import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyRetainedResumeDraft } from '../../js/tests/helpers/e2e-retained-resume-draft.mjs';

await runBrowserScenarios('retained-resume-draft', [verifyRetainedResumeDraft]);

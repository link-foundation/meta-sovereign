import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifySalaryLadder } from './helpers/e2e-salary-ladder.mjs';
import { verifyLatestResumeDiscovery } from '../../experiments/issue-56/latest-resume-discovery-browser.mjs';

await runBrowserScenarios('vacancy-discovery-settings', [
  verifySalaryLadder,
  verifyLatestResumeDiscovery,
]);

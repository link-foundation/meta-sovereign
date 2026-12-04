import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyDiscoveryBatchHandoff,
  verifyFilteredVacancyDiscovery,
  verifyMemoryVacancyDiscovery,
} from './helpers/e2e-vacancy-discovery.mjs';

await runBrowserScenarios('vacancy-discovery', [
  verifyDiscoveryBatchHandoff,
  verifyFilteredVacancyDiscovery,
  verifyMemoryVacancyDiscovery,
]);

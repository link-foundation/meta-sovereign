import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import {
  verifyCvWorkplaceFieldsSave,
  verifyCvWorkplaceQueueOpenDraft,
  verifyCvWorkplacePairOrder,
  verifyCvWorkplaceAutomaticQueue,
} from './helpers/e2e-cv-workplace-fields.mjs';

const verifyQueuedWorkplaceSave = (browser) =>
  verifyCvWorkplaceFieldsSave(browser, { queue: true, ordered: true });

await runBrowserScenarios('cv-workplace-save', [
  verifyQueuedWorkplaceSave,
  verifyCvWorkplaceQueueOpenDraft,
  verifyCvWorkplacePairOrder,
  verifyCvWorkplaceAutomaticQueue,
]);

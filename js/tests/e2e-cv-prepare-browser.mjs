import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyCvAliasWorkplaceObserver } from '../../experiments/issue-56/cv-alias-workplace-observer.mjs';
import { verifyCvAliasScheduledWorkplace } from '../../experiments/issue-56/cv-alias-scheduled-workplace.mjs';
import { verifyCvWorkplacePreparation } from './helpers/e2e-cv-workplace-prepare.mjs';
import { verifyCvPreparation } from './helpers/e2e-cv-prepare.mjs';
import { verifyCvPreparationCancellation } from './helpers/e2e-cv-prepare-cancel.mjs';
import { verifyCvWorkplaceMembership } from './helpers/e2e-cv-workplace-membership.mjs';
import { verifyCvWorkplaceFields } from './helpers/e2e-cv-workplace-fields.mjs';
import { verifyCvWorkplaceOpening } from './helpers/e2e-cv-workplace-open.mjs';
import { verifyCvWorkplaceCopy } from './helpers/e2e-cv-workplace-copy.mjs';
import { verifyCvWorkplaceAdd } from './helpers/e2e-cv-workplace-add.mjs';
import {
  verifyCvDedicatedDraftProtection,
  verifyCvWorkplaceDraftProtection,
} from './helpers/e2e-cv-workplace-draft.mjs';

await runBrowserScenarios('cv-prepare', [
  verifyCvPreparation,
  verifyCvPreparationCancellation,
  verifyCvWorkplacePreparation,
  verifyCvAliasWorkplaceObserver,
  verifyCvAliasScheduledWorkplace,
  verifyCvWorkplaceFields,
  verifyCvWorkplaceMembership,
  verifyCvWorkplaceOpening,
  verifyCvWorkplaceDraftProtection,
  verifyCvDedicatedDraftProtection,
  verifyCvWorkplaceCopy,
  verifyCvWorkplaceAdd,
]);

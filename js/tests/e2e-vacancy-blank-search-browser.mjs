import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyBlankVacancySearch } from './helpers/e2e-vacancy-blank-search.mjs';

await runBrowserScenarios('vacancy-blank-search', [verifyBlankVacancySearch]);

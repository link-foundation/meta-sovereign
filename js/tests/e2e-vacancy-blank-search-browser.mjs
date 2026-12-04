import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { verifyBlankVacancySearch } from './helpers/e2e-vacancy-blank-search.mjs';
import { verifyVacancySearchBackoff } from './helpers/e2e-vacancy-search-backoff.mjs';

await runBrowserScenarios('vacancy-blank-search', [
  verifyBlankVacancySearch,
  verifyVacancySearchBackoff,
]);

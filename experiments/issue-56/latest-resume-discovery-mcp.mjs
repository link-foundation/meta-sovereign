import { startServer } from '../../js/src/server/index.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { validateVacancySearch } from '../../js/src/jobs/search-result.js';
import { resumeListFixture } from './resume-list-fixture.mjs';
import { searchFixture } from './vacancy-fixture.mjs';

const server = await startServer({
  port: 0,
  tls: false,
  localUi: true,
  store: createMemoryStore(),
  telegramAccount: false,
  enableHandlers: false,
  enableSync: false,
  log: null,
  automations: { scheduler: false },
  vacancies: {
    availability: async () => ({ available: true }),
    readResumes: async ({ browserSlot }) => {
      console.log(JSON.stringify({ operation: 'resumes', browserSlot }));
      return resumeListFixture(browserSlot);
    },
    readSearch: async (url) => {
      console.log(JSON.stringify({ operation: 'search', url }));
      return validateVacancySearch(searchFixture(url, []), url);
    },
    readVacancy: async () => {
      throw new Error('Empty fixture search must not visit a vacancy');
    },
  },
});
console.log(`http://127.0.0.1:${server.port}/#/cv`);
process.once('SIGINT', () => server.close());
process.once('SIGTERM', () => server.close());

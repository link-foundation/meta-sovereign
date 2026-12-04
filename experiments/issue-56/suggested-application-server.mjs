import { createMemoryStore } from '../../js/src/storage/universal.js';
import { validateVacancySearch } from '../../js/src/jobs/search-result.js';
import {
  startCvFixtureServer,
  waitForCvFixtureShutdown,
} from './cv-fixture-server.mjs';
import { resumeListFixture } from './resume-list-fixture.mjs';
import { searchFixture, vacancySnapshotFixture } from './vacancy-fixture.mjs';

const server = await startCvFixtureServer({
  localUi: true,
  store: createMemoryStore(),
  vacancies: {
    availability: () => ({ available: true }),
    readResumes: ({ browserSlot }) => resumeListFixture(browserSlot),
    readSearch: (url) => validateVacancySearch(searchFixture(url), url),
    readVacancy: (url) => ({ ...vacancySnapshotFixture(), url }),
    application: {
      openSession: () => {
        throw new Error('The preview fixture cannot open an application');
      },
    },
  },
});
await waitForCvFixtureShutdown({
  base: `http://127.0.0.1:${server.port}/#/cv`,
  close: () => server.close(),
});

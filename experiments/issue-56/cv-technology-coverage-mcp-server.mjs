import { createVacancyService } from '../../js/src/jobs/service.js';
import { startServer } from '../../js/src/server/index.js';
import {
  completeCvTechnologyFixture,
  cvTechnologyFixture,
  malformedSkillsCv,
  recordCoverageFixtureSave,
} from './cv-technology-fixture.mjs';

const malformed = process.argv.includes('--malformed');
const fixture = malformed
  ? await cvTechnologyFixture({ sourceCv: malformedSkillsCv })
  : await completeCvTechnologyFixture();
const { store, artifactRoot } = fixture;
const service = createVacancyService({ store, artifactRoot });
let server;
try {
  const catalog = await service['technology-catalog']({});
  const { review } = await service['technology-review']({
    ...fixture.input,
    revision: catalog.revision,
  });
  if (!malformed) {
    await recordCoverageFixtureSave(store, review);
  }
  server = await startServer({
    localUi: true,
    port: 0,
    tls: false,
    store,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: {
      artifactRoot,
      availability: async () => ({ available: true }),
    },
  });
  console.log(`http://127.0.0.1:${server.port}/#/cv`);
  await new Promise((resolve) => process.once('SIGTERM', resolve));
} finally {
  await server?.close();
  await service.stop();
  await fixture.close();
}

import { cvPrepareFixture } from './cv-prepare-fixture.mjs';
import { startServer } from '../../js/src/server/index.js';

const fixture = await cvPrepareFixture(
  process.argv.includes('--workplace')
    ? { selected: ['en:about', 'en:jobs.0.description'] }
    : undefined
);
let server;
try {
  const vacancy = fixture.rows.find((row) =>
    row.id.startsWith('assignment-vacancy:')
  );
  await fixture.store.put({
    ...vacancy,
    skills: [...vacancy.skills, 'POSTGRES'],
  });
  server = await startServer({
    localUi: true,
    port: 0,
    tls: false,
    store: fixture.store,
    enableHandlers: false,
    enableSync: false,
    telegramAccount: false,
    log: null,
    automations: { scheduler: false },
    vacancies: {
      ...fixture.routeOptions.service,
      availability: async () => ({ available: true }),
    },
  });
  console.log(`http://127.0.0.1:${server.port}/#/cv`);
  process.stdin.resume();
  await new Promise((resolve) => process.stdin.once('data', resolve));
} finally {
  process.stdin.pause();
  await server?.close();
  await fixture.close();
  console.log(JSON.stringify({ resourcesClosed: true, ...fixture.calls }));
}

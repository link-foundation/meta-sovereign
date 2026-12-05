import { once } from 'node:events';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { startQuestionFixtureServer } from '../../js/tests/helpers/question-fixture-server.mjs';

let home;
let other;
try {
  home = await startQuestionFixtureServer({ store: createMemoryStore() }, true);
  const local = `http://127.0.0.1:${home.port}`;
  other = await startQuestionFixtureServer({
    store: createMemoryStore(),
    allowOrigins: local,
  });
  const selected = `http://127.0.0.1:${other.port}`;
  console.log(JSON.stringify({ local, selected }));
  await Promise.race([once(process, 'SIGINT'), once(process, 'SIGTERM')]);
} finally {
  await other?.close();
  await home?.close();
}

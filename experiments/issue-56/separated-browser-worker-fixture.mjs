import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildPages } from '../../js/scripts/build-pages.mjs';
import { createBrowserWorkerEndpoint } from '../../js/src/server/browser-worker-endpoint.js';
import { makeLocalCertificate } from '../../js/src/server/local-tls.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { startQuestionFixtureServer } from '../../js/tests/helpers/question-fixture-server.mjs';
import { servePages } from './pages-app-entry-fixture.mjs';
import { questionBrowserFixture } from './question-browser-fixture.mjs';

const directory = await mkdtemp(join(tmpdir(), 'issue56-separated-worker-'));
const token = 'b'.repeat(64); // Disposable test key.
let pages;
let primary;
let upstream;
let worker;

try {
  await buildPages({ destDir: directory, skipBundle: true });
  pages = await servePages(directory);
  const origin = new URL(pages.url).origin;
  primary = await startQuestionFixtureServer({
    store: createMemoryStore(),
    allowOrigins: origin,
  });
  const scenario = await questionBrowserFixture();
  upstream = await startQuestionFixtureServer({
    store: scenario.store,
    send: scenario.send,
  });
  worker = createBrowserWorkerEndpoint({
    tls: makeLocalCertificate({ authority: true }),
    origin,
    target: `http://127.0.0.1:${upstream.port}`,
    token,
  });
  worker.listen(0, '127.0.0.1');
  await once(worker, 'listening');
  console.log(
    JSON.stringify({
      client: `${pages.url}app/`,
      primary: `http://127.0.0.1:${primary.port}`,
      worker: `https://127.0.0.1:${worker.address().port}`,
      token,
    })
  );
  await Promise.race([once(process, 'SIGINT'), once(process, 'SIGTERM')]);
} finally {
  if (worker?.listening) {
    await new Promise((resolve) => worker.close(resolve));
  }
  await upstream?.close();
  await primary?.close();
  await pages?.close();
  await rm(directory, { recursive: true, force: true });
}

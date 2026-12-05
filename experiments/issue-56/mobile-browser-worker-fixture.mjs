import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { buildPages } from '../../js/scripts/build-pages.mjs';
import { servePages } from './pages-app-entry-fixture.mjs';
import { questionBrowserServer } from './question-browser-server.mjs';

const directory = await mkdtemp(join(tmpdir(), 'issue56-mobile-worker-'));
let pages;
let browser;
let worker;
try {
  await buildPages({ destDir: directory, skipBundle: true });
  pages = await servePages(directory);
  const executablePath = process.env.E2E_EXECUTABLE_PATH;
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  worker = await questionBrowserServer(browser, {
    allowOrigins: new URL(pages.url).origin,
  });
  console.log(
    JSON.stringify({ client: `${pages.url}app/`, worker: worker.base })
  );
  await new Promise((resolve) => {
    process.once('SIGINT', resolve);
    process.once('SIGTERM', resolve);
  });
} finally {
  await worker?.close();
  await browser?.close();
  await pages?.close();
  await rm(directory, { force: true, recursive: true });
}

import { createServer } from 'node:http';
import { chromium, webkit } from 'playwright';
import {
  cvCreatedWorkplaceBrowserFixture,
  openFixtureWorkplace,
} from './cv-created-workplace-browser-fixture.mjs';

const executablePath = process.env.E2E_EXECUTABLE_PATH;
const browser = await (executablePath ? chromium : webkit).launch({
  executablePath,
  headless: true,
  handleSIGTERM: false,
  handleSIGINT: false,
});
const hydrated = process.env.CV_HYDRATED_MCP === '1';
const fullNavigation = process.env.CV_FULL_NAVIGATION_MCP === '1';
const fixture = await cvCreatedWorkplaceBrowserFixture(browser, {
  buttons: process.env.CV_BUTTON_IDS_MCP === '1',
  hydrated: hydrated || fullNavigation,
  fullNavigation,
});
const openWorkplace =
  (hydrated || fullNavigation) && openFixtureWorkplace(fixture.provider);
let newDocuments = 0;
fixture.provider.on('domcontentloaded', () => newDocuments++);
const stats = async () => ({
  ...fixture.createdCounters,
  ...fixture.counters,
  snapshots:
    (await fixture.store.get('jobs-cv-snapshots:jobs'))?.snapshots ?? [],
  errors: fixture.errors,
  authenticatedProvider: false,
  ...(fullNavigation && { newDocuments }),
});
// Controls operate only the owned, routed provider fixture. MCP owns the actual UI.
const control = createServer(async (req, res) => {
  res.setHeader('content-type', 'application/json');
  try {
    if (openWorkplace && req.method === 'POST' && req.url === '/add') {
      if (!(await openWorkplace())) {
        throw new Error('Hydrated workplace baseline was refused');
      }
    } else if (req.method === 'POST' && ['/save', '/copy'].includes(req.url)) {
      await fixture.provider
        .locator('textarea')
        .fill(
          req.url === '/copy'
            ? 'Original description'
            : 'Independent MCP owner-created workplace'
        );
      await fixture.provider
        .locator('[data-qa="profile-layout-save-button"]')
        .click();
    } else if (
      req.method === 'POST' &&
      ['/mismatch', '/stale-copy'].includes(req.url)
    ) {
      await fixture.reset();
      fixture.mode(req.url === '/stale-copy' ? 'stale-export' : 'mismatch');
    } else if (req.method !== 'GET' || req.url !== '/') {
      res.statusCode = 404;
    }
    res.end(JSON.stringify(await stats()));
  } catch (error) {
    console.error(error);
    res.writeHead(500).end('{"error":"fixture"}');
  }
});
await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
console.log(
  JSON.stringify({
    pid: process.pid,
    base: fixture.base,
    control: `http://127.0.0.1:${control.address().port}`,
  })
);
let closing;
const close = () =>
  (closing ??= (async () => {
    await new Promise((resolve) => control.close(resolve));
    await fixture.close();
    await browser.close();
    console.log(JSON.stringify(await stats()));
  })());
process.once('SIGTERM', close);
process.once('SIGINT', close);

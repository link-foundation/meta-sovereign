import http from 'node:http';
import { chromium } from 'playwright';
import { cvPrepareBrowserFixture } from './cv-prepare-browser-fixture.mjs';
import { fixtureServerClose } from '../../js/tests/helpers/fixture-server.mjs';

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.E2E_EXECUTABLE_PATH,
  handleSIGINT: false,
  handleSIGTERM: false,
});
const managedEditor = process.argv.includes('--dedicated');
const fixture = await cvPrepareBrowserFixture(browser, {
  refreshPair: true,
  managedEditor,
});
const control = http.createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/owner-save') {
      await fixture.provider
        .locator('[data-qa="resume-partial-edit-save"]')
        .click({ timeout: 5000 });
    } else if (req.method !== 'GET' || req.url !== '/status') {
      res.writeHead(404).end();
      return;
    }
    const nativeSaves = await fixture.provider.evaluate(
      () => globalThis.fixtureSaves ?? 0
    );
    res.setHeader('content-type', 'application/json');
    res.end(
      JSON.stringify({
        nativeSaves,
        exportReads: fixture.exportReads(),
        refreshedPairs: fixture.pairReads.length,
        ...(managedEditor && { navigations: fixture.counters.navigations }),
      })
    );
  } catch (error) {
    res.writeHead(500).end(error.message);
  }
});
const close = fixtureServerClose(control, 'CV observation control');
await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
console.log(
  JSON.stringify({
    base: fixture.base,
    control: `http://127.0.0.1:${control.address().port}`,
  })
);
await new Promise((resolve) => {
  process.once('SIGINT', resolve);
  process.once('SIGTERM', resolve);
  if (process.stdin.isTTY) {
    process.stdin.once('data', resolve);
  }
});
await close();
try {
  await fixture.close();
} finally {
  await browser.close();
}
console.log(JSON.stringify({ resourcesClosed: true }));

import assert from 'node:assert/strict';
import {
  DEFAULT_PORTS,
  DISCOVERY_PATH,
} from '../../js/src/web/discovery-constants.js';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import {
  isolateLinkedinFixtureDiscovery,
  verifyCvLinkedinPositionReview,
} from '../../js/tests/helpers/e2e-cv-linkedin-experience.mjs';

const verifyDiscoveryIsolation = async (browser) => {
  const context = await browser.newContext();
  const base = 'http://127.0.0.1:49152';
  const requests = [];
  try {
    await isolateLinkedinFixtureDiscovery(context, base);
    // Both the document and its same-origin control are answered in this context.
    await context.route(`${base}/`, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<title>Fixture</title>',
      })
    );
    await context.route(`${base}${DISCOVERY_PATH}`, (route) =>
      route.fulfill({ json: { service: 'meta-sovereign', discovery: true } })
    );
    const page = await context.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(`${base}/`);
    const probes = DEFAULT_PORTS.map(
      (port) => `http://127.0.0.1:${port}${DISCOVERY_PATH}`
    );
    const results = await page.evaluate(
      async (urls) =>
        Promise.all(urls.map(async (url) => (await fetch(url)).json())),
      [...probes, DISCOVERY_PATH]
    );
    assert.deepEqual(results, [
      ...probes.map(() => ({})),
      { service: 'meta-sovereign', discovery: true },
    ]);
    assert.deepEqual(requests, [`${base}/`, `${base}${DISCOVERY_PATH}`]);
    return { suppressed: probes.length, sameOriginProbe: true };
  } finally {
    await context.close();
  }
};

await runBrowserScenarios(
  'linkedin-position-review-only',
  process.env.LINKEDIN_DISCOVERY_ONLY === '1'
    ? [verifyDiscoveryIsolation]
    : [verifyDiscoveryIsolation, verifyCvLinkedinPositionReview]
);

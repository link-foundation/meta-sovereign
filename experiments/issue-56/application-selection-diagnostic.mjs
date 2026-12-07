import assert from 'node:assert/strict';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { applicationNativeFixture } from './application-native-fixture.mjs';

const verifyCollectionFailure = async (browser) => {
  const fixture = await applicationNativeFixture(browser);
  const { page, base } = fixture;
  const messages = [];
  const report = console.error;
  try {
    await page.route(`${base}/api/vacancies/collect`, (route) =>
      route.fulfill({ status: 503, json: { privateFixtureValue: 'omit-me' } })
    );
    console.error = (prefix, message) => {
      report(prefix, message);
      if (prefix === '[application-selection]') {
        messages.push(JSON.parse(message));
      }
    };
    const controls = applicationPanelBrowser(fixture);
    await assert.rejects(controls.select(), { name: 'TimeoutError' });
    assert.equal(messages.length, 1);
    const [diagnostic] = messages;
    assert.equal(diagnostic.stage, 'application-status');
    assert.equal(diagnostic.requests['/api/vacancies/search'], 200);
    assert.equal(diagnostic.requests['/api/vacancies/collect'], 503);
    assert.equal(
      diagnostic.requests['/api/vacancies/application-status'],
      undefined
    );
    assert.equal(diagnostic.markers.selected, false);
    assert.equal(diagnostic.markers.vacancyError, true);
    assert.equal(diagnostic.pageErrors, 0);
    assert.equal(diagnostic.openBrowsers, 0);
    assert(!JSON.stringify(diagnostic).includes('omit-me'));

    await page.unroute(`${base}/api/vacancies/collect`);
    await controls.select();
    assert.equal(messages.length, 1);
    return { failedCollectionDistinguished: true, retrySelected: true };
  } finally {
    console.error = report;
    await fixture.close();
  }
};

await runBrowserScenarios('application-selection-diagnostic', [
  verifyCollectionFailure,
]);

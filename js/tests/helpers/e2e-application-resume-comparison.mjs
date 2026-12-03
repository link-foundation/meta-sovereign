import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from '../../../experiments/issue-56/application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from '../../../experiments/issue-56/published-web-bundle.mjs';
import { applicationPanelBrowser } from './application-panel-browser.mjs';
import { nativeApplicationForm } from './application-native-request.mjs';

export const verifyNativeApplicationResumeComparison = async (
  browser,
  {
    screenshots,
    before = false,
    mixedRequirements = !before,
    previousClassifier = false,
  } = {}
) => {
  const fixture = await applicationResumeComparisonFixture(browser, {
    mixedRequirements,
  });
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const shot = controls.screenshot(
    screenshots,
    previousClassifier ? 'previous-classifier' : 'resume-comparison'
  );
  try {
    if (before) {
      await routePublishedWebBundle(page, '80a5d5b2', [
        'js/src/web/application-panel.js',
        'js/src/web/application-state.js',
      ]);
    }
    await controls.select();
    await panel
      .locator('[data-application-option="applicationSearchUrl"]')
      .fill(fixture.searchUrl);
    await action('start').click();
    const ready = panel.locator('[data-application-state="ready"]');
    await ready.waitFor();
    const receipt = ready.locator('..');
    const comparison = panel.locator(
      '[data-application-resume-comparison="compared"]'
    );
    const owned = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
    await controls.phone();
    if (before) {
      assert.equal(await comparison.count(), 0);
      await shot('before', receipt);
    } else {
      await comparison.waitFor();
      assert.equal(
        await comparison.locator('dd').nth(0).innerText(),
        'PostgreSQL'
      );
      assert.deepEqual(
        (await comparison.locator('dd').allTextContents()).slice(1, 3),
        previousClassifier
          ? ['None', 'React Native, Docker']
          : ['React Native', 'Docker']
      );
      await shot('after', receipt);
      await controls.locales('[data-application-resume-comparison="compared"]');
    }
    assert.deepEqual(
      await owned.evaluate(() => [
        globalThis.applicationEntries,
        globalThis.applicationAttempts,
      ]),
      [0, 0]
    );
    await controls.close(owned);
    return {
      comparison: !before,
      entries: 0,
      submissions: 0,
      liveProvider: false,
    };
  } finally {
    await fixture.close();
  }
};

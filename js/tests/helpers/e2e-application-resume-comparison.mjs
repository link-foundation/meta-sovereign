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
    beforeAliases = false,
  } = {}
) => {
  const fixture = await applicationResumeComparisonFixture(browser, {
    mixedRequirements,
  });
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const shot = controls.screenshot(
    screenshots,
    beforeAliases
      ? 'resume-aliases'
      : previousClassifier
        ? 'previous-classifier'
        : 'resume-comparison'
  );
  try {
    if (before) {
      await routePublishedWebBundle(page, '80a5d5b2', [
        'js/src/web/application-panel.js',
        'js/src/web/application-state.js',
      ]);
    }
    if (beforeAliases) {
      await routePublishedWebBundle(
        page,
        '5e9e791ac3edf92d57861c331f5468ca61593e25',
        [
          'js/src/web/application-panel.js',
          'js/src/web/application-resume-comparison-view.js',
        ]
      );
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
    const aliases = panel.locator('[data-application-resume-aliases="review"]');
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
      if (beforeAliases) {
        assert.equal(await aliases.count(), 0);
        await shot('before', receipt);
      } else {
        await aliases.waitFor();
        assert.deepEqual(await aliases.locator('li').allTextContents(), [
          'PostgreSQL (Postgres)',
        ]);
        await shot('after', receipt);
        await controls.locales('[data-application-resume-aliases="review"]');
      }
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

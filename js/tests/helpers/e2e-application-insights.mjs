import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from '../../../experiments/issue-56/application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from '../../../experiments/issue-56/published-web-bundle.mjs';
import { applicationPanelBrowser } from './application-panel-browser.mjs';
import { nativeApplicationForm } from './application-native-request.mjs';

export const verifyNativeApplicationInsights = async (
  browser,
  { screenshots, before = false } = {}
) => {
  const fixture = await applicationResumeComparisonFixture(browser);
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const option = (name) => panel.locator(`[data-application-option="${name}"]`);
  try {
    if (before) {
      await routePublishedWebBundle(page, '3a116ff5', [
        'js/src/web/application-panel.js',
        'js/src/web/application-collection-view.js',
      ]);
    }
    await controls.select();
    const master = option('vacancyInsights');
    await controls.phone();
    if (before) {
      assert.equal(await master.count(), 0);
    } else {
      await master.uncheck();
    }
    for (const child of ['collectVacancies', 'compareResume']) {
      assert.equal(await option(child).isDisabled(), !before);
    }
    assert.equal(await option('applyFromVacancyPage').isEnabled(), true);
    await option('applicationSearchUrl').fill(fixture.searchUrl);
    await action('start').click();
    const ready = panel.locator('[data-application-state="ready"]');
    await ready.waitFor();
    const collection = `[data-application-collection="${before ? 'enabled' : 'insights-off'}"]`;
    await panel.locator(collection).waitFor();
    assert.match(
      await ready.locator('..').innerText(),
      /PostgreSQL \(Postgres\) and React Native/u
    );
    assert.equal(
      await panel
        .locator('[data-application-resume-comparison="compared"]')
        .count(),
      Number(before)
    );
    const shot = controls.screenshot(screenshots, 'vacancy-insights');
    await shot(before ? 'before' : 'after', ready.locator('..'));
    if (!before) {
      await controls.locales(collection);
    }
    const owned = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
    assert.deepEqual(
      await owned.evaluate(() => [
        globalThis.applicationEntries,
        globalThis.applicationAttempts,
      ]),
      [0, 0]
    );
    await controls.close(owned);
    return {
      insights: before,
      entries: 0,
      submissions: 0,
      liveProvider: false,
    };
  } finally {
    await fixture.close();
  }
};

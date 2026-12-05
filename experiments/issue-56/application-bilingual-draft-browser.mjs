import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from './published-web-bundle.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { nativeApplicationForm } from '../../js/tests/helpers/application-native-request.mjs';

const repeatDraft = async (page, generate) => {
  const release = Promise.withResolvers();
  await page.route(
    '**/api/vacancies/technology-review',
    async (route) => {
      await release.promise;
      await route.continue();
    },
    { times: 1 }
  );
  const pending = page.getByText('Working with saved evidence…', {
    exact: true,
  });
  try {
    await generate.click();
    await pending.waitFor();
  } finally {
    release.resolve();
  }
  await pending.waitFor({ state: 'hidden' });
};

export const verifyApplicationBilingualDraft = async (
  browser,
  { screenshots, before, beforeRepeat } = {}
) => {
  const fixture = await applicationResumeComparisonFixture(browser, {
    aliasDraft: true,
    managedEditor: true,
    bilingual: true,
  });
  const controls = applicationPanelBrowser(fixture);
  const { page, panel, action } = controls;
  const view = page.locator('[data-cv-technology-review]');
  const generate = view.locator('[data-cv-technology-action="generate"]');
  const capture = controls.screenshot(screenshots, 'bilingual-draft');
  try {
    const { review: prior } = await fixture.store.get(
      'jobs-cv-technology-review:jobs'
    );
    await fixture.store.delete('jobs-cv-technology-review:jobs');
    if (before) {
      await routePublishedWebBundle(page, 'bdcc8755', [
        'js/src/web/cv-technology-review.js',
        'js/src/web/cv-technology-state.js',
        'js/src/web/cv-technology-view.js',
      ]);
    } else if (beforeRepeat) {
      await routePublishedWebBundle(page, '694fe587', [
        'js/src/web/cv-technology-state.js',
      ]);
    }
    await controls.select();
    await controls.phone();
    await panel
      .locator('[data-application-option="applicationSearchUrl"]')
      .fill(fixture.searchUrl);
    await action('start').click();
    await panel.locator('[data-application-resume-aliases="review"]').waitFor();
    const choices = prior.sources.map(({ identity }) => ({
      select: view.locator(
        `[data-cv-technology-export="${identity.language}"]`
      ),
      value: `${identity.exportId}:${identity.hash}`,
    }));
    if (before) {
      assert(await generate.isDisabled());
      for (const { select } of choices) {
        assert(await select.isDisabled());
      }
      await capture('before', view);
    } else {
      for (const { select, value } of choices) {
        await select.selectOption(value);
      }
      assert(await generate.isEnabled());
      await capture('ready', view);
      await generate.click();
      const change = view.locator('[data-cv-technology-select="ru:about"]');
      await change.check();
      const draft = view.locator('[data-cv-technology-plan]');
      const fingerprint = await draft.getAttribute('data-cv-technology-plan');
      await repeatDraft(page, generate);
      assert.equal(
        await draft.getAttribute('data-cv-technology-plan'),
        fingerprint
      );
      assert.equal(await change.isChecked(), !beforeRepeat);
      await capture(
        beforeRepeat ? 'repeat-before' : 'repeat-retained',
        view.locator('[data-cv-technology-change="ru:about"]').first()
      );
      if (beforeRepeat) {
        await change.check();
      }
      await view.locator('[data-cv-technology-action="save"]').click();
      const approved = view.getByText(
        'Selected changes saved as a local review.',
        {
          exact: false,
        }
      );
      await approved.waitFor();
      const { review } = await fixture.store.get(
        'jobs-cv-technology-review:jobs'
      );
      assert.equal(review.status, 'reviewed');
      assert.deepEqual(review.selected, ['ru:about']);
      assert.equal(review.application.url, 'https://hh.ru/vacancy/123');
      await page.reload();
      await approved.waitFor();
      assert(await change.isChecked());
      await controls.phone();
    }
    const owned = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
    assert.deepEqual(
      await owned.evaluate(() => [
        globalThis.applicationEntries,
        globalThis.applicationAttempts,
      ]),
      [0, 0]
    );
    assert.equal(fixture.native.counters.attached, 0);
    await controls.close(owned);
  } finally {
    await fixture.close();
  }
};

if (import.meta.main) {
  const [screenshots, mode] = process.argv.slice(2);
  await runBrowserScenarios('application-bilingual-draft', [
    (browser) =>
      verifyApplicationBilingualDraft(browser, {
        screenshots,
        before: mode === '--before',
        beforeRepeat: mode === '--before-repeat',
      }),
  ]);
}

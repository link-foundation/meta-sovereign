import assert from 'node:assert/strict';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import { routePublishedWebBundle } from './published-web-bundle.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { nativeApplicationForm } from '../../js/tests/helpers/application-native-request.mjs';

const before = process.argv.includes('--before');
await runBrowserScenarios('application-bilingual-editor', [
  async (browser) => {
    const fixture = await applicationResumeComparisonFixture(browser, {
      aliasDraft: true,
      managedEditor: true,
      bilingual: true,
    });
    const controls = applicationPanelBrowser(fixture);
    const { page, panel, action } = controls;
    const editor = page.locator('[data-cv-preparation]');
    const prepare = editor.locator('[data-cv-prepare-change="en:about"]');
    const capture = controls.screenshot(
      'docs/screenshots/issue-56-application-bilingual-editor',
      'bilingual'
    );
    const shot = async (name) => {
      await editor.evaluate((node) => node.scrollIntoView({ block: 'center' }));
      await capture(name, editor);
    };
    try {
      if (before) {
        await routePublishedWebBundle(page, '047c8dfa', [
          'js/src/web/cv-technology-review.js',
          'js/src/web/cv-prepare-panel.js',
        ]);
      }
      await controls.select();
      await panel
        .locator('[data-application-option="applicationSearchUrl"]')
        .fill(fixture.searchUrl);
      await action('start').click();
      await panel.locator('[data-application-state="ready"]').waitFor();
      const owned = nativeApplicationForm(browser, 'https://hh.ru/vacancy/123');
      await controls.phone();
      if (before) {
        await prepare.waitFor();
        assert(await prepare.isDisabled());
        await shot('before');
        return;
      }
      await editor.locator('[data-cv-prepare-application]').waitFor();
      await shot('ready');
      await prepare.click();
      await editor
        .locator('[data-cv-preparation-state="awaiting-save"]')
        .waitFor();
      const { native } = fixture;
      assert.equal(native.exportReads(), 0);
      assert.equal(
        await native.provider.evaluate(() => globalThis.fixtureSaves),
        0
      );
      await shot('awaiting');
      const text = native.provider.locator('textarea');
      assert.match(await text.inputValue(), /PostgreSQL \(Postgres\)/u);
      const edited = `${await text.inputValue()}\nThe owner revised this text.`;
      await text.fill(edited);
      await native.provider
        .locator('[data-qa="resume-partial-edit-save"]')
        .click();
      await editor.locator('[data-cv-preparation-state="saved"]').waitFor();
      await page.reload();
      await editor.locator('[data-cv-preparation-state="saved"]').waitFor();
      assert.equal(owned.isClosed(), false);
      assert(await action('close').isEnabled());
      assert.deepEqual(
        await owned.evaluate(() => [
          globalThis.applicationEntries,
          globalThis.applicationAttempts,
        ]),
        [0, 0]
      );
      assert.equal(native.exportReads(), 1);
      const snapshots = await fixture.store.get('jobs-cv-snapshots:jobs');
      assert.equal(snapshots.snapshots[0].cv.about, edited);
      await shot('saved');
      await controls.close(owned);
      return { ownerSaves: 1, freshExports: 1, applicationActions: 0 };
    } finally {
      await fixture.close();
    }
  },
]);

import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { applicationPanelBrowser } from '../../js/tests/helpers/application-panel-browser.mjs';
import { nativeApplicationForm } from '../../js/tests/helpers/application-native-request.mjs';
import { applicationResumeComparisonFixture } from './application-resume-comparison-fixture.mjs';
import {
  seedPostgresCatalogAlias,
  cvWithPostgresAlias,
} from './technology-fixture.mjs';

const engine = process.env.E2E_BROWSER === 'webkit' ? webkit : chromium;
const browser = await engine.launch({
  executablePath: process.env.E2E_EXECUTABLE_PATH || undefined,
});
try {
  const before = process.argv.includes('--before');
  const cv = cvWithPostgresAlias();
  const fixture = await applicationResumeComparisonFixture(browser, {
    aliasDraft: true,
    managedEditor: true,
    cv,
  });
  try {
    await seedPostgresCatalogAlias(fixture.store);
    const controls = applicationPanelBrowser(fixture);
    const { panel, action } = controls;
    await controls.select();
    await controls.phone();
    await panel
      .locator('[data-application-option="applicationSearchUrl"]')
      .fill(fixture.searchUrl);
    await action('start').click();
    const aliases = panel.locator('[data-application-resume-aliases="review"]');
    await aliases.locator('[data-application-alias-action="review"]').click();
    const proposals = aliases.locator('[data-application-alias-review] pre');
    await proposals.last().waitFor();
    const expected = before
      ? 'Built PostgreSQL (Postgre SQL (Postgres)) services with React (rendering).'
      : 'Built PostgreSQL (Postgre SQL, Postgres) services with React (rendering).';
    assert.deepEqual(await proposals.allTextContents(), [cv.about, expected]);
    const capture = controls.screenshot(process.argv[2], 'application-about');
    await capture(before ? 'before' : 'review', aliases);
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
    console.log(
      JSON.stringify({
        before,
        expected,
        closed: true,
        applications: 0,
        editorAttachments: 0,
      })
    );
  } finally {
    await fixture.close();
  }
} finally {
  await browser.close();
}

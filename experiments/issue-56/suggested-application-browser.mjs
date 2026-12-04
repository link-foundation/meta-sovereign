import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';

export const verifySuggestedApplicationBatch = async (
  browser,
  {
    parent = process.env.SUGGESTED_APPLICATION_PARENT,
    screenshots = process.env.SUGGESTED_APPLICATION_SCREENSHOTS,
  } = {}
) => {
  const fixture = await vacancyBrowserFixture(browser);
  const { page, store, errors, records } = fixture;
  const batch = page.locator('[data-application-batch]');
  const start = batch.locator(
    '[data-application-batch-action="start-suggested"]'
  );
  const confirm = batch.locator(
    '[data-application-batch-field="confirmBatch"]'
  );
  const shot = async (label, target) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await target.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(screenshots, `suggested-application-${label}.png`),
      });
    }
  };
  if (parent) {
    const body = execFileSync(
      'git',
      ['show', `${parent}:js/src/web/app.min.js`],
      {
        maxBuffer: 16 * 1024 * 1024,
      }
    );
    await page.route('**/app.min.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body })
    );
  }
  try {
    await page.goto(`${fixture.base}/#/cv`);
    await confirm.waitFor();
    if (parent) {
      assert.equal(await start.count(), 0);
      await shot('before', confirm);
      return { hasSuggestedAction: false };
    }
    await start.waitFor();
    await page.locator('[data-vacancy-field="query"]').fill('Rust developer');
    await page.locator('[data-vacancy-field="remote"]').check();
    await page.locator('[data-discovery-field="maxPages"]').fill('1');
    await page.locator('[data-discovery-field="collectVacancies"]').uncheck();
    await confirm.check();
    assert.equal(await start.isDisabled(), true);
    await page
      .locator('[data-application-letter]')
      .fill('Fixture cover letter');
    await page.locator('[data-application-option="testMode"]').check();
    await page
      .locator('[data-application-option="collectVacancies"]')
      .uncheck();
    await batch
      .locator('[data-application-batch-field="maxApplications"]')
      .fill('1');
    const language = page.locator('[data-vacancy-field="resumeLanguage"]');
    await language.selectOption('en');
    await confirm.check();
    assert.equal(await start.isEnabled(), true);
    await language.selectOption('ru');
    assert.equal(await confirm.isChecked(), false);
    assert.equal(await start.isDisabled(), true);
    await language.selectOption('en');
    assert.equal(await confirm.isChecked(), false);
    assert.equal(await start.isDisabled(), true);
    await language.selectOption('ru');
    await confirm.check();
    await shot('after', start);
    await start.click();
    const done = batch.locator('[data-application-batch-phase="completed"]');
    await done.waitFor({ timeout: 75000 });
    const suggested = batch.locator(
      '[data-application-suggested-phase="batch"]'
    );
    assert.match(
      await suggested.innerText(),
      /russian-new · 1 eligible vacancy/u
    );
    assert.match(
      await suggested.locator('[data-discovery-resume-reason]').innerText(),
      /latest observed update · language inferred from résumé title/u
    );
    const [saved] = await store.query((row) =>
      row.id.startsWith('secret:jobs-application-batch:')
    );
    assert.equal(saved.options.review.testMode, true);
    assert.deepEqual(saved.options.review.confirmations, ['send']);
    assert.equal(saved.options.maxApplications, 1);
    const searches = records
      .flatMap((record) => record.navigation)
      .map((url) => new URL(url));
    const pages = searches.filter((url) => url.pathname === '/search/vacancy');
    assert.equal(pages.length, 1);
    const [search] = pages;
    assert.equal(search.searchParams.get('resume'), 'russian-new');
    assert.equal(search.searchParams.get('text'), 'Rust developer');
    assert.equal(search.searchParams.get('work_format'), 'REMOTE');
    assert.equal(
      searches.filter((url) => url.pathname === '/applicant/resumes').length,
      1
    );
    assert(records.every((row) => row.closed && row.clicks === 0));
    const count = records.length;
    await page.reload();
    await done.waitFor();
    await suggested.waitFor();
    assert.equal(records.length, count);
    await page.setViewportSize({ width: 390, height: 900 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= globalThis.innerWidth
      )
    );
    await shot('after-phone', suggested);
    assert.deepEqual(errors, []);
    return {
      hasSuggestedAction: true,
      resume: 'russian-new',
      searchPages: 1,
      query: search.searchParams.get('text'),
      remote: search.searchParams.get('work_format') === 'REMOTE',
      eligible: 1,
      providerClicks: 0,
      restored: true,
    };
  } catch (error) {
    console.error(
      '[vacancy-suggestions-fixture]',
      JSON.stringify({
        alerts: await batch.locator('[role="alert"]').allTextContents(),
        suggested: await batch
          .locator('[data-application-suggested-phase]')
          .allTextContents(),
        receipts: await batch
          .locator('[data-application-batch-phase]')
          .allTextContents(),
        navigation: records.map((row) => row.navigation),
        states: (
          await store.query((row) =>
            /^secret:jobs-(discovery|application-batch|suggested-application):/u.test(
              row.id
            )
          )
        ).map(({ phase, code }) => ({ phase, code })),
        errors,
      })
    );
    throw error;
  } finally {
    await fixture.close();
  }
};

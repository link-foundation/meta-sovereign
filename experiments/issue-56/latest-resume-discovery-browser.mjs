import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import { resizeAndAssertViewportFits } from '../../js/tests/helpers/e2e-viewport.mjs';
import {
  inputTrace,
  traceBrowserInputs,
} from '../../js/tests/helpers/e2e-input-trace.mjs';

export const verifyLatestResumeDiscovery = async (
  browser,
  {
    before = process.env.LATEST_RESUME_DISCOVERY_BEFORE === '1',
    screenshots = process.env.LATEST_RESUME_DISCOVERY_SCREENSHOTS,
  } = {}
) => {
  const fixture = await vacancyBrowserFixture(browser);
  const { page, records, errors } = fixture;
  const trace = process.env.CI_RESUME_INPUT_DEBUG === '1';
  const shot = async (label, target) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await target.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(screenshots, `latest-resume-${label}.png`),
      });
    }
  };
  try {
    if (trace) {
      await traceBrowserInputs(
        page,
        '[data-vacancy-field], [data-discovery-field], [data-discovery-action]'
      );
    }
    await page.goto(`${fixture.base}/#/cv`);
    const panel = page.locator('[data-vacancies]');
    const discovery = panel.locator('[data-vacancy-discovery]');
    const start = discovery.locator('[data-discovery-action="start"]');
    const latest = discovery.locator('[data-discovery-field="latestResume"]');
    const query = panel.locator('[data-vacancy-field="query"]');
    const resume = panel.locator('[data-vacancy-field="resume"]');
    const verifyLatestResumeControls = async () => {
      await resume.fill('invalid hash');
      assert.equal(await start.isDisabled(), true);
      await latest.check();
      await panel
        .locator('[data-vacancy-field="resumeLanguage"]')
        .selectOption('any');
      assert.equal(await start.isDisabled(), false);
      await resume.fill('russian-new');
      const searchUrl = panel.locator('[data-vacancy-field="searchUrl"]');
      await searchUrl.fill('https://hh.ru/search/vacancy?text=Python');
      assert.equal(await start.isDisabled(), true);
      assert.match(await discovery.innerText(), /Clear the pasted search URL/u);
      await searchUrl.clear();
      await shot('after', latest);
    };
    await start.waitFor();
    await query.click();
    await query.pressSequentially('Python');
    assert.equal(
      await query.inputValue(),
      'Python',
      'Search words after input'
    );
    await resume.fill('russian-new');
    if (before) {
      assert.equal(await latest.count(), 0);
      await shot('before', discovery.locator('legend'));
    } else {
      await verifyLatestResumeControls();
    }
    assert.equal(
      await query.inputValue(),
      'Python',
      'Search words before start'
    );
    await start.click();
    for (const id of ['123', '124', '125']) {
      await discovery
        .locator(`[data-discovery-card="https://hh.ru/vacancy/${id}"]`)
        .waitFor();
    }
    const completed = discovery.locator('[data-discovery-phase="completed"]');
    await completed.waitFor();
    if (!before) {
      assert.equal(
        await discovery.locator('[data-discovery-resume-reason]').innerText(),
        'latest observed update'
      );
    }
    const expected = before ? 'russian-new' : 'english';
    const [saved] = await fixture.store.query((row) =>
      row.id.startsWith('secret:jobs-discovery:')
    );
    assert.equal(saved.options.search.resume, expected);
    assert.equal(saved.options.search.query, 'Python', 'Saved search words');
    const navigated = records.flatMap((record) => record.navigation);
    const searches = navigated
      .map((url) => new URL(url))
      .filter((url) => url.pathname === '/search/vacancy');
    assert.equal(searches.length, 2);
    for (const search of searches) {
      assert.equal(search.searchParams.get('resume'), expected);
      assert.equal(search.searchParams.get('text'), 'Python');
    }
    assert.equal(
      navigated.filter((url) => url === 'https://hh.ru/applicant/resumes')
        .length,
      before ? 0 : 1
    );
    const count = records.length;
    await page.reload();
    await completed.waitFor();
    assert.equal(records.length, count);
    assert(records.every((row) => row.closed && row.clicks === 0));
    await resizeAndAssertViewportFits(page, { width: 390, height: 900 });
    await shot(before ? 'before-phone' : 'after-phone', completed);
    assert.deepEqual(errors, []);
    return {
      resume: expected,
      resumeVisits: before ? 0 : 1,
      searchPages: searches.length,
      nativeClicks: 0,
      restored: true,
    };
  } catch (error) {
    console.error(
      '[latest-resume-discovery]',
      JSON.stringify({
        navigation: records.map((row) => row.navigation),
        status: await page
          .locator('[data-vacancy-discovery] [role="alert"]')
          .allTextContents()
          .catch(() => []),
        ...(trace && { inputs: await inputTrace(page).catch(() => null) }),
      })
    );
    throw error;
  } finally {
    await fixture.close();
  }
};

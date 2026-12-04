import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { vacancyBrowserFixture } from '../../../experiments/issue-56/vacancy-browser-fixture.mjs';
import { gate } from '../../../experiments/issue-56/vacancy-fixture.mjs';
import { hhSearchUrl } from '../../src/jobs/options.js';
import { inputTrace, traceBrowserInputs } from './e2e-input-trace.mjs';

export const verifyBlankVacancySearch = async (
  browser,
  { screenshots } = {}
) => {
  const fixture = await vacancyBrowserFixture(browser);
  const { page, records } = fixture;
  const panel = page.locator('[data-vacancies]');
  const field = (name) => panel.locator(`[data-vacancy-field="${name}"]`);
  const error = panel.locator('[data-vacancy-error]');
  const card = panel.locator('[data-vacancy-card]').first();
  const search = panel.locator('[data-vacancy-action="search"]');
  const loginStatus = '**/api/vacancies/login-status?*';
  const releaseStatus = gate();
  const trace = process.env.CI_RESUME_INPUT_DEBUG === '1';
  try {
    if (trace) {
      await traceBrowserInputs(
        page,
        '[data-vacancy-field], [data-vacancy-action]'
      );
    }
    await page.route(loginStatus, async (route) => {
      await releaseStatus.promise;
      await route.continue();
    });
    await Promise.all([
      page.waitForRequest(loginStatus),
      page.goto(`${fixture.base}/#/cv`),
    ]);
    await panel.waitFor();
    assert.equal(await search.isDisabled(), true);
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await field('query').scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(screenshots, 'pending-login-status.png'),
      });
    }
    assert.equal(
      await field('query').isEnabled(),
      true,
      'Passive status reads must leave query editable'
    );
    await field('query').fill('Python');
    assert.equal(await field('query').inputValue(), 'Python');
    releaseStatus.resolve();
    await field('resume').fill('owned-resume');
    await field('salary').fill('250000');
    await field('remote').check();
    fixture.mode('blank-search');
    const releaseLaunch = fixture.holdLaunch();
    await search.click();
    await panel.locator('[data-vacancy-field="query"]:disabled').waitFor({
      timeout: 5000,
    });
    releaseLaunch();
    await card.or(error).waitFor({ timeout: 55000 });
    await card.or(error).scrollIntoViewIfNeeded();
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await page.screenshot({ path: join(screenshots, 'blank-search.png') });
    }
    const url = hhSearchUrl({
      query: 'Python',
      resume: 'owned-resume',
      salary: 250000,
      order: 'salary_desc',
      remote: true,
    });
    assert.deepEqual(
      records[0].searchRequests,
      [url, url],
      (await error.allTextContents()).join('\n')
    );
    assert.equal(
      await panel.locator('[data-vacancy-card]').count(),
      2,
      (await error.allTextContents()).join('\n')
    );
    assert.match(await card.innerText(), /от 250 000 ₽/u);
    assert.equal(
      await panel.locator('[data-vacancy-action="next"]').isEnabled(),
      true
    );
    assert.deepEqual(records[0].navigation, [url]);
    assert.equal(records[0].closed, true);
    assert.equal(records[0].clicks, 0);
    assert.deepEqual(fixture.errors, []);
    return {
      samePageReads: records[0].searchRequests,
      reloads: 1,
      cards: 2,
      closed: true,
      providerClicks: 0,
    };
  } catch (failure) {
    if (trace) {
      const inputs = await inputTrace(page).catch(() => null);
      console.error('[vacancy-blank-input]', JSON.stringify(inputs));
    }
    throw failure;
  } finally {
    releaseStatus.resolve();
    await fixture.close();
  }
};

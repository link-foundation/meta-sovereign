import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { vacancyBrowserFixture } from '../../../experiments/issue-56/vacancy-browser-fixture.mjs';
import { vacancyBackoffTiming } from '../../../experiments/issue-56/vacancy-search-backoff-fixture.mjs';
import { assertViewportFits } from './e2e-viewport.mjs';
import { inputTrace, traceBrowserInputs } from './e2e-input-trace.mjs';

export const verifyVacancySearchBackoff = async (
  browser,
  { screenshots = process.env.VACANCY_BACKOFF_SCREENSHOTS, parentReader } = {}
) => {
  const fixture = await vacancyBrowserFixture(browser, {
    searchReader: parentReader,
    searchTiming: vacancyBackoffTiming(),
  });
  const { page, records } = fixture;
  const panel = page.locator('[data-vacancies]');
  const discovery = panel.locator('[data-vacancy-discovery]');
  const completed = discovery.locator('[data-discovery-phase="completed"]');
  const failed = discovery.locator('[data-discovery-phase="failed"]');
  const cards = discovery.locator('[data-discovery-card]');
  const trace = process.env.CI_RESUME_INPUT_DEBUG === '1';
  try {
    if (trace) {
      await traceBrowserInputs(
        page,
        '[data-vacancy-field="query"], [data-discovery-field="maxPages"], [data-discovery-action="start"]'
      );
    }
    fixture.mode('backoff-search');
    await page.goto(`${fixture.base}/#/cv`);
    await panel.locator('[data-vacancy-field="query"]').fill('Python');
    await discovery.locator('[data-discovery-field="maxPages"]').fill('1');
    await discovery.locator('[data-discovery-action="start"]').click();
    const receipt = completed.or(failed);
    await receipt.waitFor({ timeout: 60000 });
    const phase = await receipt.getAttribute('data-discovery-phase');
    const summary = await receipt.innerText();
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await receipt.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(screenshots, parentReader ? 'before.png' : 'after.png'),
      });
      if (!parentReader) {
        await page.setViewportSize({ width: 390, height: 844 });
        await assertViewportFits(page);
        await receipt.scrollIntoViewIfNeeded();
        await page.screenshot({ path: join(screenshots, 'phone.png') });
      }
    }
    const { navigation, searchRequests, searchAt } = records[0];
    assert.equal(navigation.length, 1);
    assert.equal(new URL(navigation[0]).searchParams.get('text'), 'Python');
    assert.deepEqual(
      searchRequests,
      Array(parentReader ? 2 : 3).fill(navigation[0])
    );
    assert(records.every((row) => row.closed && row.clicks === 0));
    assert.deepEqual(fixture.errors, []);
    if (parentReader) {
      assert.equal(phase, 'failed');
      assert.match(summary, /jobs-search-unavailable/u);
      assert.equal(await cards.count(), 0);
    } else {
      assert.equal(phase, 'completed', summary);
      assert.match(summary, /Pages visited: 1/u);
      assert.equal(await cards.count(), 2);
      assert.deepEqual(searchAt, [0, 20_000, 60_000]);
    }
    return {
      phase,
      cards: await cards.count(),
      nativeRequests: searchRequests,
      observedAtMs: searchAt,
      providerClicks: 0,
    };
  } catch (failure) {
    if (trace) {
      const inputs = await inputTrace(page).catch(() => null);
      console.error('[vacancy-backoff-input]', JSON.stringify(inputs));
    }
    throw failure;
  } finally {
    await fixture.close();
  }
};

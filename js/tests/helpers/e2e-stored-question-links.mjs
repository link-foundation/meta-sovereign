import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../src/web/tutorial.js';
import { watchFixturePages } from './e2e-page-errors.mjs';
import { decoded } from './e2e-form-review.mjs';
import { assertViewportFits } from './e2e-viewport.mjs';

const capturePreview = async (page, evidence, screenshots, before) => {
  for (const phone of [false, true]) {
    if (phone) {
      await page.setViewportSize({ width: 390, height: 844 });
    }
    await evidence.scrollIntoViewIfNeeded();
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await page.screenshot({
        path: join(
          screenshots,
          `${before ? 'before' : 'after'}${phone ? '-phone' : ''}.png`
        ),
      });
    }
    await assertViewportFits(page);
  }
};

/** One stored conversation exercises the ordinary shared preview. */
export const verifyStoredQuestionLinks = async (
  browser,
  {
    fixtureFactory,
    automation,
    target,
    targets = [target],
    screenshots,
    before = false,
    beforeMissingDraft = false,
    expectDraft = !(before && beforeMissingDraft),
    requiresReview = !before,
    match,
  }
) => {
  const fixture = await fixtureFactory();
  const context = await browser.newContext({
    viewport: { width: 1180, height: 950 },
  });
  const errors = [];
  watchFixturePages(context, browser, fixture.base, errors);
  try {
    const page = await context.newPage();
    await page.addInitScript(
      ({ key, version }) => {
        globalThis.localStorage.setItem(
          key,
          JSON.stringify({ off: true, v: version })
        );
        globalThis.localStorage.setItem('metaSovereignLocale', 'en');
      },
      { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
    );
    await page.goto(`${fixture.base}/#/automation`);
    await page.locator(`[data-automation="${automation}"]`).first().click();
    const pending = page.waitForResponse((response) =>
      response.url().endsWith('/api/automations/plan')
    );
    await page
      .locator('form.automation-editor')
      .getByRole('button', { name: 'Preview', exact: true })
      .click();
    const plan = await decoded(await pending);
    assert.equal(plan.drafts.length, expectDraft ? 1 : 0);
    if (expectDraft) {
      assert.equal(plan.drafts[0].answer.requiresReview, requiresReview);
      if (match) {
        assert.equal(plan.drafts[0].answer.match, match);
      }
    }
    const evidence = page
      .locator(
        expectDraft
          ? '.automation-plan [data-answer-evidence]'
          : '.automation-plan'
      )
      .first();
    await evidence.waitFor();
    const destinations = evidence.locator('[data-question-links] code');
    assert.equal(await destinations.count(), before ? 0 : targets.length);
    if (!before) {
      assert.deepEqual(await destinations.allTextContents(), targets);
      assert.equal(await destinations.locator('a').count(), 0);
    }
    await capturePreview(page, evidence, screenshots, before);
    assert.deepEqual(fixture.stats(), { sends: 0, liveProvider: false });
    assert.deepEqual(errors, []);
    return {
      cases: 1,
      hiddenTargetVisible: !before && targets.length > 0,
      requiresReview: requiresReview && expectDraft,
      match,
      drafts: plan.drafts.length,
      pageErrors: errors,
      sends: 0,
      resourcesClosedOnExit: true,
    };
  } finally {
    await context.close();
    await fixture.close();
  }
};

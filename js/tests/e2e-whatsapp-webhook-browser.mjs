import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { whatsappSignedBrowserFixture } from '../../experiments/issue-56/whatsapp-signed-server.mjs';
import {
  whatsappChat,
  whatsappContactTargets,
  whatsappQuestion,
  whatsappQuestionAutomation,
} from '../../experiments/issue-56/question-whatsapp-links-fixture.mjs';
import { TUTORIAL_STORAGE_KEY, TUTORIAL_VERSION } from '../src/web/tutorial.js';
import { runBrowserScenarios } from './helpers/e2e-browser-scenarios.mjs';
import { decoded } from './helpers/e2e-form-review.mjs';
import { watchFixturePages } from './helpers/e2e-page-errors.mjs';
import { assertViewportFits } from './helpers/e2e-viewport.mjs';

const capture = async (page, file) => {
  const directory = process.env.WHATSAPP_WEBHOOK_SCREENSHOTS;
  if (directory) {
    await mkdir(directory, { recursive: true });
    await page.screenshot({ path: join(directory, file) });
  }
};

const reviewAnswer = async (page, base) => {
  await page.goto(`${base}/#/automation`);
  await page
    .locator(`[data-automation="${whatsappQuestionAutomation.id}"]`)
    .first()
    .click();
  const response = page.waitForResponse((response) =>
    response.url().endsWith('/api/automations/plan')
  );
  await page
    .locator('form.automation-editor')
    .getByRole('button', { name: 'Preview', exact: true })
    .click();
  const plan = await decoded(await response);
  assert.equal(plan.drafts.length, 1);
  assert.equal(plan.drafts[0].answer.requiresReview, true);
  const evidence = page
    .locator('.automation-plan [data-answer-evidence]')
    .first();
  await evidence.waitFor();
  assert.deepEqual(
    await evidence.locator('[data-question-links] code').allTextContents(),
    whatsappContactTargets
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await evidence.scrollIntoViewIfNeeded();
  await assertViewportFits(page);
  await capture(page, 'after-phone.png');
};

const verifyWhatsappWebhook = async (browser) => {
  const fixture = await whatsappSignedBrowserFixture();
  const context = await browser.newContext({
    viewport: { width: 1180, height: 950 },
    serviceWorkers: 'block',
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
    const provider = `${fixture.base}/#conn-whatsapp/manual`;
    await page.goto(provider);
    const panel = page.locator('[data-whatsapp-cloud="configured"]');
    await panel
      .getByRole('status')
      .getByText(/waiting for its first signed event/)
      .waitFor();
    const response = await fixture.deliver();
    assert.equal(response.status, 200);
    await response.text();
    await panel
      .getByRole('button', { name: 'Refresh callback status' })
      .click();
    await panel
      .getByRole('status')
      .getByText(/Saved 2 new messages/)
      .waitFor();
    await panel.scrollIntoViewIfNeeded();
    await assertViewportFits(page);
    await capture(page, 'after.png');

    await page.goto(
      `${fixture.base}/#chat=${encodeURIComponent(`whatsapp:${whatsappChat}`)}`
    );
    await page
      .locator('[data-message]')
      .filter({ hasText: whatsappQuestion })
      .waitFor();
    await reviewAnswer(page, fixture.base);
    await page.goto(provider);
    await panel
      .getByRole('status')
      .getByText(/Saved 2 new messages/)
      .waitFor();
    const statusPath = (url) => url.pathname === '/api/whatsapp/cloud';
    await page.route(statusPath, (route) => route.fulfill({ status: 503 }));
    const refused = page.waitForResponse((response) =>
      statusPath(new URL(response.url()))
    );
    await panel
      .getByRole('button', { name: 'Refresh callback status' })
      .click();
    assert.equal((await refused).status(), 503);
    await panel
      .getByRole('alert')
      .filter({ hasText: 'Callback status is unavailable.' })
      .waitFor();
    await page.unroute(statusPath);
    await panel
      .getByRole('button', { name: 'Refresh callback status' })
      .click();
    await panel.getByRole('alert').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []);
    assert.deepEqual(fixture.stats(), { sends: 0, liveProvider: false });
    return { signed: 2, reviewDestinations: 3, sends: 0 };
  } finally {
    await context.close();
    await fixture.close();
  }
};

await runBrowserScenarios('whatsapp-webhook', [verifyWhatsappWebhook]);

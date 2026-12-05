import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { whatsappSignedBrowserFixture } from '../../experiments/issue-56/whatsapp-signed-server.mjs';
import {
  outgoingId,
  outgoingText,
} from '../../experiments/issue-56/whatsapp-delivery-fixture.mjs';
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

const setupPage = async (context) => {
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
  return page;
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
    const page = await setupPage(context);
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

const verifyWhatsappDelivery = async (browser) => {
  const fixture = await whatsappSignedBrowserFixture({ mockDelivery: true });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  const errors = [];
  watchFixturePages(context, browser, fixture.base, errors);
  try {
    const imported = await fixture.deliver();
    assert.equal(imported.status, 200);
    await imported.text();
    const page = await setupPage(context);
    const chat = `${fixture.base}/#chat=${encodeURIComponent(`whatsapp:${whatsappChat}`)}`;
    await page.goto(chat);
    await page
      .locator('[data-message]')
      .filter({ hasText: whatsappQuestion })
      .waitFor();
    const composer = page.locator('.chat-composer textarea');
    await composer.fill(outgoingText);
    await composer.press('Enter');
    const message = page.locator(`[data-message="msg:whatsapp:${outgoingId}"]`);
    await message.getByRole('img', { name: /Accepted by WhatsApp/ }).waitFor();
    await capture(page, 'delivery-accepted.png');
    const unsent = 'Keep this draft during live receipts.';
    await composer.fill(unsent);

    const observe = async (state, label) => {
      const event = await fixture.sendStatus({
        id: outgoingId,
        status: state,
        timestamp: '1795305610',
        recipient_id: whatsappChat,
        biz_opaque_callback_data:
          fixture.requests[0].body.biz_opaque_callback_data,
      });
      assert.equal(event.status, 200);
      await event.text();
      await message.getByRole('img', { name: label, exact: true }).waitFor();
      assert.equal(await composer.inputValue(), unsent);
      await assertViewportFits(page);
    };
    await observe('failed', 'WhatsApp reported a delivery failure');
    const failure = message
      .getByRole('alert')
      .filter({ hasText: 'WhatsApp reported a delivery failure' });
    const footer = message.locator('.bubble-time');
    const failureBox = await failure.boundingBox();
    const footerBox = await footer.boundingBox();
    assert.ok(
      failureBox && footerBox && footerBox.y + footerBox.height <= failureBox.y
    );
    assert.equal(await message.locator('[data-action="retry"]').count(), 0);
    await capture(page, 'delivery-failed.png');
    await observe('delivered', 'Delivered');
    await capture(page, 'delivery-delivered.png');
    const deliveryColor = () =>
      message
        .locator('.bubble-status')
        .evaluate((icon) => globalThis.getComputedStyle(icon).color);
    const deliveredColor = await deliveryColor();
    await observe('read', 'Read');
    assert.notEqual(await deliveryColor(), deliveredColor);
    await page.reload();
    await message.getByRole('img', { name: 'Read', exact: true }).waitFor();
    await capture(page, 'delivery-read.png');
    assert.equal(
      await page
        .locator('[data-message]')
        .filter({ hasText: outgoingText })
        .count(),
      1
    );
    await page.goto(`${fixture.base}/#conn-whatsapp/manual`);
    const receipt = page
      .locator('[data-whatsapp-cloud]')
      .getByRole('status')
      .getByText(/Delivery states updated \(1\)/);
    await receipt.scrollIntoViewIfNeeded();
    await capture(page, 'delivery-connections.png');
    assert.deepEqual(errors, []);
    assert.equal(fixture.requests.length, 1);
    assert.equal(fixture.browserSends(), 0);
    return {
      accepted: true,
      failed: true,
      delivered: true,
      read: true,
      graphRequests: 1,
      liveProvider: false,
    };
  } finally {
    await context.close();
    await fixture.close();
  }
};

await runBrowserScenarios('whatsapp-webhook', [
  verifyWhatsappWebhook,
  verifyWhatsappDelivery,
]);

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  seedWhatsappImportLinks,
  whatsappContactTargets,
  whatsappContactWebhookFixture,
  whatsappQuestionAutomation,
} from '../../../experiments/issue-56/question-whatsapp-links-fixture.mjs';
import { questionApiLinksServer } from '../../../experiments/issue-56/question-api-links-server.mjs';
import { decoded } from './e2e-form-review.mjs';
import { watchFixturePages } from './e2e-page-errors.mjs';
import { assertViewportFits } from './e2e-viewport.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../src/web/tutorial.js';

const verifyOfflineImport = async (page, base, archive, input) => {
  // Keep serving the app shell while its API is unavailable.
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(`${base}/#conn-whatsapp/manual`);
  await page.reload();
  const offline = whatsappContactWebhookFixture();
  const offlineChat = '15555550199';
  const offlineBody = 'WhatsApp question available only on this device.';
  const offlineMessages = offline.entry[0].changes[0].value.messages;
  for (const message of offlineMessages) {
    message.from = offlineChat;
    message.id += '.offline';
  }
  offlineMessages[1].text.body = offlineBody;
  await input.setInputFiles({
    name: 'offline-event.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(offline)),
  });
  await archive
    .getByText('Imported 2 messages from offline-event.json.')
    .waitFor();
  await page.goto(
    `${base}/#chat=${encodeURIComponent(`whatsapp:${offlineChat}`)}`
  );
  await page
    .locator('[data-message]')
    .filter({ hasText: offlineBody })
    .waitFor();
};

export const verifyWhatsappCloudImport = async (browser) => {
  const storeDir = await mkdtemp(join(tmpdir(), 'ms-whatsapp-import-browser-'));
  const fixture = await questionApiLinksServer(seedWhatsappImportLinks, {
    storeDir,
  });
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
    await page.goto(`${fixture.base}/#conn-whatsapp/manual`);
    const archive = page.locator('.provider-archive-import');
    const input = archive.locator('input[type=file]');
    assert.match(await input.getAttribute('accept'), /\.json/);
    const payload = JSON.stringify(whatsappContactWebhookFixture());
    await input.setInputFiles({
      name: 'whatsapp-cloud-import-fixture.json',
      mimeType: 'application/json',
      buffer: Buffer.from(payload),
    });
    const imported = archive.getByText('Imported 2 messages', { exact: false });
    await imported.waitFor();
    await assertViewportFits(page);

    const screenshots = process.env.WHATSAPP_CLOUD_IMPORT_SCREENSHOTS;
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await archive.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(screenshots, 'after.png') });
    }

    await archive.locator('textarea').fill(payload);
    await archive.getByRole('button', { name: /import.*paste/i }).click();
    await archive
      .getByText(/Imported 2 messages from pasted snippet/)
      .waitFor();

    await page.goto(`${fixture.base}/#/automation`);
    await page
      .locator(`[data-automation="${whatsappQuestionAutomation.id}"]`)
      .first()
      .click();
    const pending = page.waitForResponse((response) =>
      response.url().endsWith('/api/automations/plan')
    );
    await page
      .locator('form.automation-editor')
      .getByRole('button', { name: 'Preview', exact: true })
      .click();
    const plan = await decoded(await pending);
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
    if (screenshots) {
      await page.screenshot({ path: join(screenshots, 'after-phone.png') });
    }

    await verifyOfflineImport(page, fixture.base, archive, input);
    assert.deepEqual(errors, []);
    assert.deepEqual(fixture.stats(), { sends: 0, liveProvider: false });
    return {
      file: 2,
      paste: 2,
      offline: 2,
      drafts: 1,
      destinations: 3,
      sends: 0,
    };
  } finally {
    await context.close();
    await fixture.close();
    await rm(storeDir, { recursive: true, force: true });
  }
};

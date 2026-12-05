import assert from 'node:assert/strict';
import { applicationNativeFixture } from '../../../experiments/issue-56/application-native-fixture.mjs';
import { applicationPanelBrowser } from './application-panel-browser.mjs';
import {
  nativeApplicationForm,
  nativeApplicationQueue,
} from './application-native-request.mjs';
import { decodeWire } from '../../src/transport/lino.js';
import { inputTrace, traceBrowserInputs } from './e2e-input-trace.mjs';

const pacingRefusalCode =
  /^(?:jobs-[a-z-]{1,70}|bad-(?:json|lino)|unsupported-media|too-large|aborted|forbidden|STORE_[A-Z_]{1,60})$/u;

const tracePacingStart = async ({ page, base, records, errors }) => {
  const requests = [];
  const seen = new WeakMap();
  await traceBrowserInputs(
    page,
    '[data-application-option], [data-application-action="start"]'
  );
  page.on('request', (request) => {
    if (
      requests.length >= 8 ||
      request.url() !== `${base}/api/vacancies/application-open`
    ) {
      return;
    }
    const observation = { outcome: 'pending' };
    seen.set(request, { observation, started: Date.now() });
    requests.push(observation);
    try {
      const { applicationIntervalSeconds, autoSelectResumeLanguage } =
        decodeWire(
          request.postDataBuffer(),
          request.headers()['content-type'],
          { jsonCompatibility: true }
        );
      observation.applicationIntervalSeconds = applicationIntervalSeconds;
      observation.autoSelectResumeLanguage = autoSelectResumeLanguage;
    } catch {
      observation.unreadable = true;
    }
  });
  const finish = (request, outcome) => {
    const tracked = seen.get(request);
    if (tracked) {
      const { observation, started } = tracked;
      observation.outcome = outcome;
      observation.elapsedMs = Date.now() - started;
      return observation;
    }
  };
  page.on('response', async (response) => {
    const observation = finish(response.request(), response.status());
    if (!observation || response.status() < 400) {
      return;
    }
    try {
      const { code } = decodeWire(
        await response.body(),
        response.headers()['content-type'],
        { jsonCompatibility: true }
      );
      observation.code =
        typeof code === 'string' && pacingRefusalCode.test(code)
          ? code
          : 'unrecognized';
    } catch {
      observation.unreadableOutcome = true;
    }
  });
  page.on('requestfailed', (request) => finish(request, 'network-failure'));
  return async () => {
    const markers = await page.evaluate(() => ({
      states: Array.from(
        document.querySelectorAll('[data-application-state]'),
        (node) => node.dataset.applicationState
      ),
      pacing: document.querySelector('[data-application-pacing]')?.dataset
        .applicationPacing,
      startDisabled: document.querySelector('[data-application-action="start"]')
        ?.disabled,
      unknown: Boolean(document.querySelector('[data-application-unknown]')),
      vacancyError: document
        .querySelector('[data-vacancy-error]')
        ?.textContent?.slice(0, 200),
    }));
    console.error(
      '[application-pacing-input]',
      JSON.stringify({
        markers,
        requests,
        browsers: records.length,
        openBrowsers: records.filter((row) => !row.closed).length,
        navigation: records.slice(-8).map((row) => ({
          attempts: row.navigation.length,
          elapsedMs: row.navigationMs ?? null,
          closed: row.closed,
        })),
        pageErrors: errors.length,
        inputs: await inputTrace(page),
      })
    );
  };
};

/** One finite native review, a saved cross-slot wait, then explicit eligibility. */
export const verifyNativeApplicationPacing = async (browser) => {
  const clock = { value: Date.parse('2026-11-14T16:00:00.000Z') };
  const fixture = await applicationNativeFixture(browser, {
    application: { now: () => clock.value, pacingRandom: () => 0 },
  });
  const controls = applicationPanelBrowser(fixture);
  const { panel, action, page } = controls;
  const shot = controls.screenshot(
    process.env.APPLICATION_PACING_SCREENSHOTS ?? process.env.E2E_ARTIFACT_DIR,
    process.env.APPLICATION_PACING_SCREENSHOT_PREFIX ?? 'application-pacing'
  );
  let traceFailure;
  try {
    if (process.env.CI_RESUME_INPUT_DEBUG === '1') {
      traceFailure = await tracePacingStart(fixture);
    }
    await controls.select();
    await shot('settings');
    const enabled = panel.locator('[data-application-option="pacing"]');
    assert.equal(
      await enabled.count(),
      1,
      'The optional pacing control is absent.'
    );
    await enabled.check();
    await panel.locator('[data-application-pacing-interval]').fill('0');
    await action('start').click();
    await panel.locator('[data-application-state="ready"]').waitFor();
    await action('queue').click();
    await panel.locator('[data-application-pacing="waiting"]').waitFor();
    const first = (await nativeApplicationQueue(fixture)).pacing;
    assert.equal(first.intervalMs, 120000);
    assert.equal(first.saved, true);
    const owned = browser
      .contexts()
      .flatMap((context) => context.pages())
      .find((candidate) => candidate.url() === 'https://hh.ru/vacancy/123');
    await controls.close(owned);
    await action('release').click();
    assert.equal(await action('start').isDisabled(), true);
    await shot('waiting');
    await controls.locales('[data-application-pacing="waiting"]', async () => {
      const vacancies = page.locator('[data-vacancies]');
      await vacancies.locator('[data-vacancy-field="query"]').fill('Python');
      await vacancies.locator('[data-vacancy-action="search"]').click();
      await vacancies
        .locator('[data-vacancy-action="collect"]')
        .first()
        .click();
      await panel.locator('[data-application-state="interrupted"]').waitFor();
      await action('release').click();
      assert.equal(await action('start').isDisabled(), true);
    });
    await controls.phone();
    await shot('phone');
    const beforeExpiry = fixture.records.length;
    clock.value = Date.parse(first.nextAt);
    await action('queue').click();
    await panel.locator('[data-application-pacing="ready"]').waitFor();
    assert.equal(await action('start').isEnabled(), true);
    assert.equal(
      fixture.records.length,
      beforeExpiry,
      'Expiry must not open a review.'
    );
    await shot('eligible');
    // Reloaded settings are intentionally local; opt in to the next review again.
    await enabled.check();
    await panel
      .locator('[data-application-option="autoSelectResumeLanguage"]')
      .uncheck();
    await action('start').click();
    await panel.locator('[data-application-state="ready"]').waitFor();
    await controls.confirmed('enter');
    await panel.locator('[data-application-state="review"]').waitFor();
    const native = nativeApplicationForm(browser);
    // This is a manual owner click on the isolated native fixture, not automation.
    await native.locator('[type="submit"]').click();
    await action('read').click();
    await panel.locator('[data-application-state="delivered"]').waitFor();
    await action('queue').click();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-application-pacing]')
        ?.textContent.includes('1')
    );
    const final = (await nativeApplicationQueue(fixture)).pacing;
    assert.equal(final.deliveries, 1);
    assert.equal(final.baseMs, 110000);
    assert.equal(
      await native.evaluate(() => globalThis.applicationAttempts),
      1
    );
    await shot('delivered');
    await controls.close(native);
    return {
      saved: true,
      intervalMs: first.intervalMs,
      locales: 4,
      phone: true,
      expiryOpened: false,
      nativeDeliveries: final.deliveries,
      automaticSends: 0,
      browsersClosed: true,
      errors: fixture.errors,
    };
  } catch (failure) {
    await traceFailure?.().catch(() => {});
    throw failure;
  } finally {
    await fixture.close();
  }
};

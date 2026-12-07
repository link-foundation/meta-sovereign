import assert from 'node:assert/strict';
import { questionBrowserUi } from './question-browser-ui.mjs';

export const verifyQuestionBrowserCapabilities = async (
  browser,
  { screenshots } = {}
) => {
  const scenario = await questionBrowserUi(browser, { screenshots });
  const { fixture, page, controls, open, inspect, status, shot } = scenario;
  const capabilities = '**/api/automations/answers/browser';
  const review = `${capabilities}/status`;
  const reload = controls.getByRole('button', {
    name: 'Reload browser capabilities and last review',
    exact: true,
  });
  const unavailable = controls.getByText(
    'Connect a server with browser answer support to use these controls.',
    { exact: true }
  );
  const send = controls.locator('[data-browser-answer-select]');
  try {
    await scenario.run(
      'browser actions follow confirmed worker capabilities',
      async () => {
        await open();
        await page.setViewportSize({ width: 390, height: 844 });
        await inspect();
        await controls.getByRole('radio', { name: 'Yes', exact: true }).check();
        assert.equal(await send.isEnabled(), true);

        await page.route(capabilities, (route) =>
          route.fulfill({ status: 404, json: { error: 'unknown route' } })
        );
        await reload.click();
        await unavailable.waitFor();
        await unavailable.scrollIntoViewIfNeeded();
        await shot('browser-worker-unavailable');
        if (await send.count()) {
          await send.scrollIntoViewIfNeeded();
          await shot('stale-browser-action');
        }
        assert.equal(await send.count(), 0);
        assert.equal(
          await controls.locator('[data-browser-answer-inspect]').count(),
          0
        );
        assert.equal((await fixture.stats()).clicks, 0);

        await page.unroute(capabilities);
        const release = Promise.withResolvers();
        await page.route(
          review,
          async (route) => {
            await release.promise;
            await route.continue();
          },
          { times: 1 }
        );
        try {
          await Promise.all([page.waitForRequest(review), reload.click()]);
          await status('review').waitFor();
          assert.equal(await send.isEnabled(), false);
          assert.equal((await fixture.stats()).clicks, 0);
          await send.scrollIntoViewIfNeeded();
          await shot('browser-worker-restoring');
        } finally {
          release.resolve();
        }
        await controls
          .locator('[data-browser-answer-select]:enabled')
          .waitFor();
        assert.equal((await fixture.stats()).clicks, 0);
        await send.scrollIntoViewIfNeeded();
        await shot('browser-worker-restored');
        await send.click();
        await status('sent').waitFor();
        assert.equal((await fixture.stats()).clicks, 1);
      }
    );
    await scenario.run(
      'disconnect withdraws browser actions without a capability reload',
      async () => {
        const disconnected = '**/api/**';
        await page.route(disconnected, (route) => route.abort());
        await page.evaluate(() => {
          void globalThis.__msApi.health();
        });
        await unavailable.waitFor({ timeout: 35000 });
        assert.equal(await send.count(), 0);
        assert.equal(
          await controls.locator('[data-browser-answer-watch]').count(),
          0
        );
        await page.unroute(disconnected);
        await reload.click();
        await status('sent').waitFor();
        await reload.and(controls.locator('button:enabled')).waitFor();
        assert.equal(await send.isEnabled(), false);
        assert.equal((await fixture.stats()).clicks, 1);
      }
    );
    return scenario.result();
  } finally {
    await scenario.close();
  }
};

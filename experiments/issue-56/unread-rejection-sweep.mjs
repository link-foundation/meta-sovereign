import assert from 'node:assert/strict';
import {
  openUnread,
  ownerState,
  recoverUnread,
} from '../../js/tests/helpers/e2e-question-unread-controls.mjs';
import { questionBrowserUi } from '../../js/tests/helpers/question-browser-ui.mjs';

export const verifyNativeRejectionSweep = async (browser) => {
  if (browser.browserType().name() !== 'chromium') {
    return { nativeFocusRequired: true };
  }
  const scenario = await questionBrowserUi(browser, {
    screenshots: process.env.REJECTION_SWEEP_SCREENSHOTS,
    serverOptions: { unreadReview: true, unreadNotices: true },
    group: 'unread-rejection-sweep',
  });
  const { fixture, page, run, shot } = scenario;
  try {
    await scenario.open();
    const unread = await openUnread(scenario.controls);
    const original = await ownerState(fixture.page);
    await run(
      'only the unread rejection is opened and receives a reply',
      async () => {
        await unread.locator('[data-browser-unread-notices]').check();
        const scope = unread.getByRole('checkbox', {
          name: 'Only unread HeadHunter rejections',
        });
        assert.equal(await scope.isChecked(), false);
        await scope.check();
        await unread.locator('[data-browser-unread-confirm]').check();
        await unread
          .getByRole('button', { name: 'Check unread rejections' })
          .click();
        await unread
          .getByText('Visited 1 of 1 observed rejection candidates.')
          .waitFor();
        await unread.getByText('May I ask why?', { exact: true }).waitFor();
        assert.deepEqual((await fixture.stats()).visits, ['9']);
        assert.deepEqual((await fixture.stats()).replies, {
          9: 'May I ask why?',
        });
        const { chat, unread: counters } = await fixture.page.evaluate(
          () => globalThis.fixture
        );
        assert.equal(chat, '7');
        assert.equal(counters['8'], 1);
        assert.equal(counters['9'], 0);
        assert.deepEqual(await ownerState(fixture.page), {
          ...original,
          sends: 1,
        });
        await unread.scrollIntoViewIfNeeded();
        await shot('rejection-sweep');
        await page.reload();
        await scenario.open();
        const recovered = await openUnread(scenario.controls);
        await recoverUnread(recovered);
        await recovered
          .getByText('Visited 1 of 1 observed rejection candidates.')
          .waitFor();
        assert.equal((await fixture.stats()).sends, 1);
      }
    );
    return scenario.result();
  } finally {
    await scenario.close();
  }
};

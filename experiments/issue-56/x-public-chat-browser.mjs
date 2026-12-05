import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { xUpdatesToLinks } from '../../js/src/sources/x.js';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { watchFixturePages } from '../../js/tests/helpers/e2e-page-errors.mjs';
import { assertViewportFits } from '../../js/tests/helpers/e2e-viewport.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../js/src/web/tutorial.js';
import {
  questionApiLinksServer,
  serveQuestionLinkFixture,
} from './question-api-links-server.mjs';

const publicRow = (id, thread, text) =>
  xUpdatesToLinks([{ id, conversation_id: thread, author_id: '13', text }])[0];
const fixtureFactory = () =>
  questionApiLinksServer(async () => {
    const store = createMemoryStore();
    const current = publicRow(
      '301',
      '300',
      'A public X post with local history.'
    );
    const thread = '500';
    const legacy = publicRow(
      '501',
      thread,
      'An X mention saved before this update.'
    );
    const [privateDm] = xUpdatesToLinks([
      {
        id: '601',
        event_type: 'MessageCreate',
        dm_conversation_id: '23-24',
        sender_id: '24',
        text: 'A private X message.',
      },
    ]);
    await store.putMany([
      { ...current, chat: 'post:300' },
      { ...legacy, chat: thread },
      privateDm,
    ]);
    return store;
  });

export const verifyPublicXChat = async (browser) => {
  const fixture = await fixtureFactory();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const errors = [];
  watchFixturePages(context, browser, fixture.base, errors);
  const before = process.argv.includes('--before');
  const screenshots = process.env.X_PUBLIC_CHAT_SCREENSHOTS;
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
    for (const [chat, id] of [
      ['post:300', '301'],
      ['500', '501'],
      ['23-24', '601'],
    ]) {
      await page.goto(`${fixture.base}/#chat=x:${chat}`);
      await page.locator(`[data-row="msg:x:${id}"]`).waitFor();
      const composer = page.locator('.chat-composer textarea');
      const bar = page.locator('[data-x-public-thread]');
      if (before || id === '601') {
        await composer.waitFor();
        assert.equal(await bar.count(), 0);
      } else {
        await bar.waitFor();
        assert.equal(
          await bar.textContent(),
          'Read-only in Chat. Reply to public threads on X.'
        );
        assert.equal(await composer.count(), 0);
        assert.match(
          await page.locator('.chat-header-title').textContent(),
          /public thread/u
        );
      }
      await assertViewportFits(page);
      if (screenshots && id === '501') {
        await mkdir(screenshots, { recursive: true });
        await page.screenshot({
          path: join(screenshots, `${before ? 'before' : 'after'}-phone.png`),
        });
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(fixture.stats(), { sends: 0, liveProvider: false });
    return {
      publicThreads: 2,
      privateThreads: 1,
      sends: 0,
      pageErrors: errors,
    };
  } finally {
    await context.close();
    await fixture.close();
  }
};

if (process.argv[1]?.endsWith('x-public-chat-browser.mjs')) {
  if (process.argv.includes('--fixture')) {
    serveQuestionLinkFixture(await fixtureFactory());
  } else {
    await runBrowserScenarios('x-public-chat', [verifyPublicXChat]);
  }
}

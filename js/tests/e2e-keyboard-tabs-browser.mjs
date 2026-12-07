import { createMemoryStore } from '../src/storage/universal.js';
import { TUTORIAL_STORAGE_KEY, TUTORIAL_VERSION } from '../src/web/tutorial.js';
import { assert, openChatApp } from './helpers/e2e-chat.mjs';

const store = createMemoryStore();
await store.put({
  id: 'msg:telegram:111:1',
  source: 'telegram',
  chat: '111',
  chatName: 'Keyboard fixture',
  chatType: 'user',
  sender: '111',
  body: 'Hello',
  timestamp: '2026-01-01T00:00:00.000Z',
});
const { base, page, until, finish } = await openChatApp('keyboard-tabs', {
  store,
});

await page.route(
  (url) => url.origin !== base && /^https?:$/.test(url.protocol),
  (route) => route.abort()
);
await page.addInitScript(
  ({ key, version }) =>
    globalThis.localStorage.setItem(
      key,
      JSON.stringify({ off: true, v: version })
    ),
  { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
);

const move = async (tabs, key, expected) => {
  await page.keyboard.press(key);
  await until(
    () =>
      tabs.evaluate((node, index) => {
        const items = [...node.querySelectorAll(':scope > [role="tab"]')];
        return (
          node.ownerDocument.activeElement === items.at(index) &&
          items.every((tab) => {
            const selected = tab === items.at(index);
            return (
              tab.tabIndex === (selected ? 0 : -1) &&
              tab.getAttribute('aria-selected') === String(selected)
            );
          })
        );
      }, expected),
    `${key} activates and focuses tab ${expected}`,
    2_000
  );
};

await finish(async () => {
  await page.goto(base);
  await page.locator('button[data-view="chat"]').click();
  const filters = page.locator('.chat-filters[role="tablist"]');
  const first = filters.getByRole('tab').first();
  await first.focus();
  await move(filters, 'End', -1);
  await move(filters, 'ArrowRight', 0);
  await move(filters, 'ArrowLeft', -1);
  await move(filters, 'Home', 0);

  await page.locator('button[data-view="connections"]').click();
  await page
    .locator(
      'article[data-provider-id="telegram"] [data-action="open-connection-detail"]'
    )
    .click();
  const modes = page.locator('#conn-telegram [role="tablist"]');
  const browserMode = modes.getByRole('tab').first();
  await browserMode.click();
  await browserMode.focus();
  await move(modes, 'End', -1);
  assert(
    await page.locator('#conn-panel-manual').isVisible(),
    'manual panel visible'
  );
  await move(modes, 'Home', 0);
  assert(
    await page.locator('#conn-panel-import').isVisible(),
    'browser panel visible'
  );
});

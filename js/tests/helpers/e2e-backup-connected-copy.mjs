import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { assert } from './e2e-chat.mjs';
import { accessBrowserRoot } from './e2e-backup-local.mjs';
import { resizeAndAssertViewportFits } from './e2e-viewport.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../src/web/tutorial.js';

const viewport = { width: 390, height: 844 };
const changeAfterBackup = 'This record was edited after the backup';
const fileAction = '[data-action="backup-copy-to-device"]';

const screenshot = async (page, evidence, phase) => {
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    await page.screenshot({ path: path.join(evidence, `${phase}.png`) });
  }
};

const openFixture = async ({ context, base, parent }) => {
  let online = true;
  let corrupt = false;
  let reads = 0;
  await context.addInitScript(
    ({ key, version }) =>
      globalThis.localStorage.setItem(
        key,
        JSON.stringify({ off: true, v: version })
      ),
    { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
  );
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base) {
      return route.abort();
    }
    if (parent && url.pathname === '/app.min.js') {
      return route.fulfill({ path: parent, contentType: 'text/javascript' });
    }
    if (
      !online &&
      (url.pathname.startsWith('/api/') || url.pathname === '/links')
    ) {
      return route.fulfill({ status: 404 });
    }
    if (url.pathname === '/api/backups/file') {
      reads += 1;
      if (corrupt) {
        const response = await route.fetch();
        const body = await response.body();
        body[body.length - 1] ^= 0xff;
        return route.fulfill({ response, body });
      }
    }
    return route.continue();
  });
  const page = await context.newPage();
  await page.goto(`${base}/#backup`);
  return {
    page,
    disconnect: () => {
      online = false;
    },
    damage: (next) => {
      corrupt = next;
    },
    reads: () => reads,
  };
};

const checkCopy = async ({ context, base, parent, evidence, format, note }) => {
  const { page, reads, damage, disconnect } = await openFixture({
    context,
    base,
    parent,
  });
  const rows = page.locator('[data-backup-file]');
  const row = rows.filter({ hasText: `${format} Lino dump` });
  await row.scrollIntoViewIfNeeded({ timeout: 8000 });
  await resizeAndAssertViewportFits(page, viewport);
  const button = row.locator(fileAction);
  await screenshot(page, evidence, parent ? 'before' : 'after');
  assert((await button.count()) === 1, 'the listed dump can be copied locally');
  assert(
    (await rows
      .filter({ hasText: 'Recovery archive' })
      .locator(fileAction)
      .count()) === 0,
    'the server-only archive has no browser copy action'
  );
  const localNote = async () =>
    (await accessBrowserRoot(page))?.find((record) => record.id === note.id);
  assert(!(await localNote()), 'the connected browser has no copy yet');
  const dialog = page.locator('[data-dialog="backup-copy-device"]');
  const say = async (action) =>
    dialog.getByRole('button', { name: action, exact: true }).click();
  const status = page.locator('[data-backup-status]');
  await button.click();
  const source = await dialog.innerText();
  assert(source.includes(base), 'the owner confirms the exact source');
  assert(
    source.includes(await row.getAttribute('data-backup-file')),
    'the owner confirms the exact file'
  );
  await screenshot(page, evidence, 'confirm');
  await say('Cancel');
  assert(reads() === 0, 'cancel leaves the dump unread');
  damage(true);
  await button.click();
  await say('Copy to this device');
  await page
    .getByText('The selected file could not be verified and saved here.', {
      exact: false,
    })
    .waitFor({ timeout: 8000 });
  assert(!(await localNote()), 'a corrupt dump leaves the browser unchanged');
  damage(false);
  await button.click();
  await say('Copy to this device');
  try {
    await page
      .getByText(/^Saved [1-9]\d* records? on this device\.$/)
      .waitFor({ timeout: 8000 });
  } catch (error) {
    throw new Error(
      `The ${format} copy reported “${await status.textContent()}”`,
      {
        cause: error,
      }
    );
  }
  await status.scrollIntoViewIfNeeded();
  await screenshot(page, evidence, 'receipt');
  assert((await localNote())?.body === note.body, 'the recovered notes match');
  disconnect();
  await page.reload();
  await page
    .locator('[data-action="backup-local-download-text"]')
    .waitFor({ timeout: 8000 });
  assert(
    (await localNote())?.body === note.body,
    'the note survives offline reload'
  );
  assert(reads() === 2, 'only confirmed attempts read the dump');
  console.log(
    '[backup-connected-copy]',
    JSON.stringify({ format, reads: reads(), offline: true })
  );
};

export const verifyConnectedRecoveryCopy = async ({
  page,
  base,
  store,
  note,
  evidence,
  parent,
}) => {
  await store.put({ ...note, body: changeAfterBackup });
  try {
    for (const format of parent ? ['Binary'] : ['Text', 'Binary']) {
      const context = await page.context().browser().newContext({ viewport });
      try {
        await checkCopy({
          context,
          base,
          parent,
          evidence: format === 'Binary' ? evidence : undefined,
          format,
          note,
        });
      } finally {
        await context.close();
      }
    }
    assert(
      (await store.get(note.id)).body === changeAfterBackup,
      'the connected workspace keeps its newer record'
    );
  } finally {
    await store.put(note);
  }
};

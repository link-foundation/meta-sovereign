import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  openArchiveSettingsContext,
  openDeviceLibrary,
} from './e2e-archive-device-placement.mjs';
import { resizeAndAssertViewportFits } from './e2e-viewport.mjs';

const viewport = { width: 390, height: 844 };
const name = (bytes) =>
  `${createHash('sha256').update(bytes).digest('hex')}.txt`;
const removed = name('Archive notes');
const newBytes = 'A file received after returning to the workspace';
const received = name(newBytes);
const screenshot = async (page, phase) => {
  const directory = process.env.ARCHIVE_DEVICE_AUTOMATIC_EVIDENCE;
  if (directory) {
    await page.screenshot({ path: join(directory, `${phase}.png`) });
  }
};

const enable = async ({ library, page, requested, base }) => {
  const start = library.locator('[data-action="archive-auto-start"]');
  await start.scrollIntoViewIfNeeded({ timeout: 5000 });
  const dialog = page.locator('[data-dialog="enable-automatic-archive"]');
  await start.click();
  assert.ok((await dialog.innerText()).includes(base));
  await screenshot(page, 'confirm');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(
    requested,
    [],
    'automatic placement must be confirmed first'
  );
  await start.click();
  await dialog.getByRole('button', { name: 'Copy automatically' }).click();
  await library
    .locator('[data-archive-automatic-receipt="finished"]')
    .getByText('3 saved · 0 already here · 0 too large · 0 failed', {
      exact: true,
    })
    .waitFor({ timeout: 10000 });
};

const removeFile = async (library, page) => {
  await library
    .getByRole('button', { name: `Remove device copy · ${removed}` })
    .click();
  await page.locator('[data-action="remove-device-file-yes"]').click();
  await library
    .getByRole('button', { name: `Download · ${removed}` })
    .waitFor({ state: 'hidden' });
};

const reconnect = async (context) => {
  await context.setOffline(true);
  await context.setOffline(false);
};

export const verifyArchivePlacementPolicy = async ({
  page,
  base,
  dir,
  isolateDiscovery,
}) => {
  const parent = process.env.ARCHIVE_DEVICE_AUTOMATIC_PARENT_BUNDLE;
  const context = await openArchiveSettingsContext({
    page,
    base,
    isolateDiscovery,
    parent,
  });
  const nextPath = join(dir, 'media', 'facebook', received);
  try {
    const requested = [];
    await context.route(
      (url) => url.origin === base && url.pathname.startsWith('/api/media/'),
      (route) => {
        if (route.request().method() === 'GET') {
          requested.push(
            new URL(route.request().url()).pathname.split('/').pop()
          );
        }
        return route.continue();
      }
    );
    const next = await context.newPage();
    const library = await openDeviceLibrary(next, base);
    await library
      .getByText('No saved files on this page.')
      .scrollIntoViewIfNeeded();
    if (parent) {
      await screenshot(next, 'before');
    }
    await enable({ library, page: next, requested, base });
    await removeFile(library, next);
    await writeFile(nextPath, newBytes);
    await reconnect(context);
    const receipt = library.locator(
      '[data-archive-automatic-receipt="finished"]'
    );
    await receipt
      .getByText('1 saved · 2 already here · 0 too large · 0 failed', {
        exact: true,
      })
      .waitFor({ timeout: 10000 });
    await receipt
      .getByText('1 excluded by your choice', { exact: true })
      .waitFor();
    assert.deepEqual(requested.slice(-2), ['catalog', received]);
    assert.equal(requested.filter((read) => read === removed).length, 1);
    await receipt.scrollIntoViewIfNeeded();
    await resizeAndAssertViewportFits(next, viewport);
    await screenshot(next, 'after');

    await next.reload();
    const reopened = await openDeviceLibrary(next, base);
    await reopened
      .locator('[data-archive-automatic-receipt="finished"]')
      .getByText('0 saved · 3 already here · 0 too large · 0 failed', {
        exact: true,
      })
      .waitFor({ timeout: 10000 });
    await reopened.locator('[data-action="archive-auto-stop"]').click();
    const readsBeforeStop = requested.length;
    await next.reload();
    const stopped = await openDeviceLibrary(next, base);
    await stopped.locator('[data-action="archive-auto-start"]').waitFor();
    await stopped
      .getByRole('button', { name: `Download · ${received}` })
      .waitFor();
    assert.equal(requested.length, readsBeforeStop);
    assert.equal(
      await stopped
        .getByRole('button', { name: `Download · ${removed}` })
        .count(),
      0
    );
    console.log(
      '[archive-placement-policy] verified live reconnection, exact-source preference, individual exclusion and persistent disable'
    );
  } finally {
    await context.close();
    await rm(nextPath, { force: true });
  }
};

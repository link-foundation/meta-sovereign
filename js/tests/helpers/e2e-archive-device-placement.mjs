import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { open, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { MAX_COPY_BYTES } from '../../src/sources/archive/device-transfer.js';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../src/web/tutorial.js';
import { resizeAndAssertViewportFits } from './e2e-viewport.mjs';

const viewport = { width: 390, height: 844 };
const notes = Buffer.from('Archive notes');
const notesName = `${createHash('sha256').update(notes).digest('hex')}.txt`;
const tooLargeName = `${'e'.repeat(64)}.bin`;
const screenshot = async (page, name) => {
  const directory = process.env.ARCHIVE_DEVICE_PLACEMENT_EVIDENCE;
  if (directory) {
    await page.screenshot({ path: join(directory, `${name}.png`) });
  }
};

export const openDeviceLibrary = async (page, base) => {
  await page.goto(`${base}/#/settings`);
  const toggle = page.locator('[data-action="device-files-open"]');
  await toggle.click();
  await toggle.scrollIntoViewIfNeeded();
  return page.locator('[data-archive-device-library]');
};

export const openArchiveSettingsContext = async ({
  page,
  base,
  isolateDiscovery,
  parent,
}) => {
  const context = await page.context().browser().newContext({
    viewport,
    acceptDownloads: true,
  });
  try {
    await isolateDiscovery(context);
    if (parent) {
      await context.route(
        (url) => url.origin === base && url.pathname === '/app.min.js',
        (route) =>
          route.fulfill({ path: parent, contentType: 'text/javascript' })
      );
    }
    await context.addInitScript(
      ({ key, version }) =>
        globalThis.localStorage.setItem(
          key,
          JSON.stringify({ off: true, v: version })
        ),
      { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
    );
    return context;
  } catch (error) {
    await context.close();
    throw error;
  }
};

const keepWithRetry = async (page, library, requested) => {
  const copy = library.locator('[data-action="archive-copy-from-server"]');
  const dialog = page.locator('[data-dialog="copy-archive-to-device"]');
  const receipt = library.locator(
    '[data-archive-placement-receipt="finished"]'
  );
  await copy.click({ timeout: 5000 });
  assert.match(await dialog.innerText(), /16\.0 MB/);
  await screenshot(page, 'confirm');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await screenshot(page, 'after');
  assert.deepEqual(requested, [], 'file reads require confirmation');

  const confirm = async () => {
    await copy.click();
    await dialog
      .getByRole('button', { name: 'Copy archived attachments' })
      .click();
  };
  await confirm();
  await receipt
    .getByText('2 saved · 0 already here · 1 too large · 1 failed', {
      exact: true,
    })
    .waitFor({ timeout: 10000 });
  await receipt.scrollIntoViewIfNeeded();
  await screenshot(page, 'receipt');
  assert.equal(requested.length, 3);
  await confirm();
  await receipt
    .getByText('1 saved · 2 already here · 1 too large · 0 failed', {
      exact: true,
    })
    .waitFor({ timeout: 10000 });
  assert.equal(requested.length, 4);
  assert.equal(requested.at(-1), notesName);
  assert.ok(!requested.includes(tooLargeName));
};

export const verifyArchiveDevicePlacement = async ({
  page,
  base,
  dir,
  isolateDiscovery,
}) => {
  const parent = process.env.ARCHIVE_DEVICE_PLACEMENT_PARENT_BUNDLE;
  const context = await openArchiveSettingsContext({
    page,
    base,
    isolateDiscovery,
    parent,
  });
  const largePath = join(dir, 'media', 'facebook', tooLargeName);
  try {
    const large = await open(largePath, 'w');
    try {
      await large.truncate(MAX_COPY_BYTES + 1);
    } finally {
      await large.close();
    }
    const requested = [];
    let breakNotes = true;
    await context.route(
      (url) =>
        url.origin === base && url.pathname.startsWith('/api/media/facebook/'),
      (route) => {
        const name = new URL(route.request().url()).pathname.split('/').pop();
        requested.push(name);
        if (breakNotes && name === notesName) {
          breakNotes = false;
          return route.fulfill({ status: 503 });
        }
        return route.continue();
      }
    );
    const next = await context.newPage();
    const library = await openDeviceLibrary(next, base);
    await library
      .getByText('No saved files on this page.')
      .scrollIntoViewIfNeeded();
    await resizeAndAssertViewportFits(next, viewport);
    if (parent) {
      await screenshot(next, 'before');
    }
    await keepWithRetry(next, library, requested);

    await context.route(
      (url) => url.origin === base && url.pathname.startsWith('/api/'),
      (route) => route.abort()
    );
    await next.reload();
    const reopened = await openDeviceLibrary(next, base);
    const [download] = await Promise.all([
      next.waitForEvent('download', { timeout: 5000 }),
      reopened.getByRole('button', { name: `Download · ${notesName}` }).click(),
    ]);
    assert.deepEqual(await readFile(await download.path()), notes);
    assert.equal(requested.length, 4, 'offline download uses the device copy');
    await resizeAndAssertViewportFits(next, viewport);
    console.log(
      '[archive-device-placement] verified confirmed copy, retry of only missing bytes and offline download'
    );
  } finally {
    await context.close();
    await rm(largePath, { force: true });
  }
};

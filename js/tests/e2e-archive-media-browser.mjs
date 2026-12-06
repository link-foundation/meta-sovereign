// Real browser e2e for imported archive media and reactions (R-Z15): a fake
// Facebook chat in a memory store holds a message with a stored picture and
// a reaction (with who reacted), a message with a stored PDF, and a message
// whose file was never imported. The page must draw the picture from
// /api/media (it loads), a file chip with name and size, a "media not
// imported" chip instead of a broken image, and the reaction with its
// actors in the title. Then a Facebook .zip picked in the Connections import
// box is streamed to /api/archive/upload and imported as Facebook (R-Z23).
// Nothing reaches a network. Not part of `npm test`:
//
//   RUN_BROWSER_E2E=1 npm run test:e2e:archive-media
//   RUN_BROWSER_E2E=1 npm run test:e2e:archive-media:webkit

import { createHash } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { makeArchiveMediaFixture } from './helpers/archive-media-fixture.mjs';
import { TUTORIAL_STORAGE_KEY, TUTORIAL_VERSION } from '../src/web/tutorial.js';
import { assert, openChatApp } from './helpers/e2e-chat.mjs';
import { verifyArchiveDevicePlacement } from './helpers/e2e-archive-device-placement.mjs';
import { verifyArchivePlacementPolicy } from './helpers/e2e-archive-placement-policy.mjs';
import { resizeAndAssertViewportFits } from './helpers/e2e-viewport.mjs';
import { zipOf } from './helpers/zip-fixture.js';

const { dir, store, pngHash } = await makeArchiveMediaFixture();

const { base, page, until, finish } = await openChatApp('archive-media', {
  store,
  serverOptions: { storeDir: dir },
});

const fixtureApis = (url) =>
  url.origin === base && url.pathname.startsWith('/api/');
const isolateDiscovery = (context) =>
  context.route(
    (url) =>
      (url.protocol === 'http:' || url.protocol === 'https:') &&
      url.origin !== base,
    (route) =>
      route.fulfill({
        status: 503,
        headers: { 'Access-Control-Allow-Origin': base },
      })
  );
await isolateDiscovery(page.context());

const assertSnippet = async ({ detail, label, provider }) => {
  const status = detail.locator('.provider-archive-import .row > span.meta');
  const receipt = await status
    .filter({ hasText: /Import failed|Imported \d+ messages? from/i })
    .textContent({ timeout: 10000 });
  if (process.env.ARCHIVE_SNIPPET_SCREENSHOTS === '1') {
    const phase = receipt.includes('Import failed') ? 'before' : 'after';
    await status.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: `docs/screenshots/issue-56-${provider}-archive-snippet-${phase}.png`,
    });
  }
  assert(
    receipt.includes(`Imported 1 messages from ${label}`),
    `${provider} plain archive import receipt: ${receipt}`
  );
};

const assertCachedSnippet = async (chat, body) => {
  await page.goto(`${base}/#chat=${encodeURIComponent(chat)}`);
  await page
    .locator('[data-message]')
    .filter({ hasText: body })
    .waitFor({ timeout: 10000 });
};

const verifyManualArchives = async (facebook) => {
  const body = 'One pasted Messenger message';
  await facebook.locator('[data-action="archive-paste"]').fill(
    JSON.stringify({
      title: 'Manual Messenger archive',
      thread_path: 'inbox/manual_messenger',
      messages: [
        {
          sender_name: 'Messenger fixture',
          timestamp_ms: 1760000000000,
          content: body,
        },
      ],
    })
  );
  await facebook.locator('[data-action="archive-import"]').click();
  await assertSnippet({
    detail: facebook,
    label: 'pasted snippet',
    provider: 'facebook',
  });

  // Serve the app shell while making the connected server API unavailable.
  await page.route(fixtureApis, (route) => route.abort());
  await page.goto(`${base}/#conn-telegram/manual`);
  await page.reload();
  const telegram = page.locator('#conn-telegram');
  const file = 'result.json';
  const text = 'One uploaded Telegram message';
  await telegram.locator('[data-action="archive-file"]').setInputFiles({
    name: file,
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        id: 7900,
        name: 'Manual Telegram archive',
        messages: [
          { id: 7901, type: 'message', text, date: '2026-01-01T10:00:00Z' },
        ],
      })
    ),
  });
  await assertSnippet({
    detail: telegram,
    label: file,
    provider: 'telegram',
  });
  await page.reload();
  await assertCachedSnippet('facebook:manual_messenger', body);
  await assertCachedSnippet('telegram:7900', text);
};

const verifyDeviceTransfer = async (library) => {
  const [exported] = await Promise.all([
    page.waitForEvent('download', { timeout: 5000 }),
    library
      .getByRole('button', { name: 'Export transfer file · cat.png' })
      .click(),
  ]);
  assert(
    exported.suggestedFilename() === 'cat.png.ms-attachment',
    'transfer file extension'
  );
  const secondBytes = Buffer.from('A second offline attachment');
  const secondHash = createHash('sha256').update(secondBytes).digest('hex');
  const secondItem = {
    path: `/api/media/whatsapp/${secondHash}.txt`,
    size: secondBytes.length,
    name: 'note.txt',
  };
  const secondBuffer = Buffer.concat([
    Buffer.from(`MS-ATTACHMENT/1\n${JSON.stringify(secondItem)}\n`),
    secondBytes,
  ]);
  const transferPayload = (name, buffer) => ({
    name,
    buffer,
    mimeType: 'application/octet-stream',
  });
  const destination = await page.context().browser().newContext();
  try {
    await isolateDiscovery(destination);
    await destination.route(fixtureApis, (route) => route.abort());
    await destination.addInitScript(
      ({ key, version }) =>
        globalThis.localStorage.setItem(
          key,
          JSON.stringify({ off: true, v: version })
        ),
      { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
    );
    const restored = await destination.newPage();
    restored.setDefaultTimeout(5000);
    await restored.goto(`${base}/#/settings`);
    const manage = restored.locator('[data-action="device-files-open"]');
    await manage.click();
    await restored.getByText('No saved files on this page.').waitFor();
    const [chooser] = await Promise.all([
      restored.waitForEvent('filechooser'),
      restored
        .getByRole('button', { name: 'Import transfer files', exact: true })
        .click(),
    ]);
    assert(chooser.isMultiple(), 'the import picker accepts several files');
    await chooser.setFiles([
      transferPayload(
        exported.suggestedFilename(),
        await readFile(await exported.path())
      ),
      transferPayload('damaged.ms-attachment', Buffer.from('damaged')),
      transferPayload('note.txt.ms-attachment', secondBuffer),
    ]);
    await restored.getByText('2 attachments saved on this device.').waitFor();
    await restored
      .getByRole('alert')
      .filter({
        hasText: 'Could not verify or store the attachment transfer.',
      })
      .waitFor();
    await restored
      .getByRole('list', {
        name: 'Files that could not be imported',
      })
      .getByText('damaged.ms-attachment')
      .waitFor();
    await restored.reload();
    await manage.click();
    for (const [name, hash] of [
      ['cat.png', pngHash],
      ['note.txt', secondHash],
    ]) {
      const [download] = await Promise.all([
        restored.waitForEvent('download'),
        restored.getByRole('button', { name: `Download · ${name}` }).click(),
      ]);
      assert(
        download.suggestedFilename() === name,
        'restored original filename'
      );
      assert(
        createHash('sha256')
          .update(await readFile(await download.path()))
          .digest('hex') === hash,
        'the second context retained the original bytes with the server API blocked'
      );
    }
  } finally {
    await destination.close();
  }
  console.log(
    '[archive-device-copy] verified transfer to a second offline browser context'
  );
};

const verifyDeviceCopy = async (image) => {
  const copy = page.getByRole('button', {
    name: /Keep on this device · cat.png/,
  });
  await copy.waitFor({ timeout: 5000 });
  await copy.click();
  const ready = page
    .getByRole('status', {
      name: '',
    })
    .filter({ hasText: 'Available offline on this device' });
  await ready.waitFor({ timeout: 5000 });
  console.log('[archive-device-copy] verified save readback');
  await until(
    () =>
      image.evaluate(
        (img) =>
          img.complete && img.naturalWidth === 1 && img.src.startsWith('blob:')
      ),
    'verified local image rendered'
  );
  const previewWidth = await image.evaluate((img) => {
    const root = img.ownerDocument.documentElement;
    const rootFontSize = Number.parseFloat(
      globalThis.getComputedStyle(root).fontSize
    );
    return img.getBoundingClientRect().width / rootFontSize;
  });
  assert(
    previewWidth <= 10.01,
    `the small preview should stay within 10rem, got ${previewWidth}rem`
  );

  const sourcePattern = '**/api/media/facebook/**';
  let mediaReads = 0;
  const offline = async (route) => {
    mediaReads += 1;
    await route.abort();
  };
  await page.route(sourcePattern, offline);
  try {
    await page.reload();
    await page.locator('[data-chat="facebook:thread1"]').click();
    await ready.waitFor({ timeout: 5000 });
    await until(
      () =>
        image.evaluate(
          (img) =>
            img.complete &&
            img.naturalWidth === 1 &&
            img.src.startsWith('blob:')
        ),
      'kept image after reload'
    );
    assert(
      mediaReads === 0,
      'kept image renders without reading its server URL'
    );
    assert(
      (await page
        .getByRole('button', { name: /Keep on this device · plan.pdf/ })
        .count()) === 1,
      'the unselected attachment has no device copy'
    );
  } finally {
    await page.unroute(sourcePattern, offline);
  }
  await page
    .getByRole('button', { name: /Remove device copy · cat.png/ })
    .click();
  await copy.waitFor({ timeout: 5000 });
  await until(
    () =>
      image.evaluate(
        (img) =>
          img.complete && img.naturalWidth === 1 && !img.src.startsWith('blob:')
      ),
    'source remains readable after removing its device copy'
  );
  console.log(
    '[archive-device-copy] verified selected copy, offline reload and local-only removal'
  );

  await copy.click();
  await ready.waitFor({ timeout: 5000 });
  const abortApi = (route) => route.abort();
  await page.route(fixtureApis, abortApi);
  try {
    await page.goto(`${base}/#/settings`);
    await page.reload();
    await page
      .locator('[data-action="device-files-open"]')
      .click({ timeout: 5000 });
    const library = page.locator('[data-archive-device-library]');
    const downloadButton = library.getByRole('button', {
      name: 'Download · cat.png',
    });
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 5000 }),
      downloadButton.click({ timeout: 5000 }),
    ]);
    assert(
      download.suggestedFilename() === 'cat.png',
      'original filename survives an offline Settings reload'
    );
    const hash = createHash('sha256')
      .update(await readFile(await download.path()))
      .digest('hex');
    assert(hash === pngHash, 'library downloads the verified saved bytes');
    await verifyDeviceTransfer(library);

    const remove = library.getByRole('button', {
      name: 'Remove device copy · cat.png',
    });
    await remove.click();
    await page.locator('[data-action="remove-device-file-no"]').click();
    await downloadButton.waitFor({ timeout: 5000 });
    await remove.click();
    await page.locator('[data-action="remove-device-file-yes"]').click();
    await library
      .getByText('No saved files on this page.')
      .waitFor({ timeout: 5000 });
  } finally {
    await page.unroute(fixtureApis, abortApi);
  }
  await page.goto(`${base}/#chat=facebook%3Athread1`);
  await page.reload();
  await copy.waitFor({ timeout: 5000 });
  await until(
    () =>
      image.evaluate(
        (img) =>
          img.complete && img.naturalWidth === 1 && !img.src.startsWith('blob:')
      ),
    'server image remains readable after removing its copy from Settings'
  );
  console.log(
    '[archive-device-copy] verified offline Settings download, cancellation and removal'
  );
};

const selectedDeviceMediaRoute = '**/api/media/facebook/**';

const verifySelectedCopiesOffline = async () => {
  let offlineReads = 0;
  const block = async (route) => {
    offlineReads += 1;
    await route.abort();
  };
  await page.route(selectedDeviceMediaRoute, block);
  try {
    await page.goto(`${base}/#chat=facebook%3Athread1`);
    await page.reload();
    await until(
      () =>
        page
          .locator(
            '[data-archive-media] [src^="blob:"], [data-archive-media] a[data-archive-file][href^="blob:"]'
          )
          .count()
          .then((n) => n === 2),
      'selected files use their copies after reload'
    );
    assert(
      offlineReads === 0,
      'offline copies require zero server media requests'
    );
    assert(
      await page.getByText('Media not imported: lost.jpg').isVisible(),
      'unavailable file remains visible'
    );
    assert(
      await page
        .getByRole('button', { name: 'Keep on this device · notes.txt' })
        .isVisible(),
      'the unselected imported file has no device copy'
    );
  } finally {
    await page.unroute(selectedDeviceMediaRoute, block);
  }
};

const verifySelectedDeviceCopies = async () => {
  const top = page.locator('.selection-top');
  const keep = top.locator('[data-action="keep-files"]');
  const dialog = page.locator('[data-dialog="keep-selected-files"]');
  const receipts = dialog.getByRole('status');
  const picture = page.getByText('look at this', { exact: true });
  const pdfChip = page.locator('a[data-archive-file]', { hasText: 'plan.pdf' });
  const document = page.locator('[data-row]').filter({ has: pdfChip });
  await resizeAndAssertViewportFits(page, { width: 390, height: 844 });
  await picture.click({ button: 'right' });
  await page.locator('[role="menu"] [data-action="select"]').click();
  await document.locator('.bubble-check').click();
  const screenshots = process.env.ARCHIVE_DEVICE_SELECTION_SCREENSHOTS;
  if (process.env.ARCHIVE_DEVICE_SELECTION_PARENT === '1') {
    await top.waitFor();
    assert((await keep.count()) === 0, 'parent toolbar lacks batch placement');
    if (screenshots) {
      await top.screenshot({
        path: join(screenshots, 'before.png'),
        animations: 'disabled',
      });
    }
    return;
  }
  await keep.waitFor({ timeout: 5000 });
  assert((await keep.innerText()).includes('2'), 'two imported files selected');
  if (screenshots) {
    await top.screenshot({
      path: join(screenshots, 'after.png'),
      animations: 'disabled',
    });
  }
  const requested = [];
  let rejectPdf = true;
  const track = async (route) => {
    const request = route.request();
    if (request.resourceType() === 'fetch') {
      const file = new URL(request.url()).pathname.split('.').at(-1);
      requested.push(file);
      if (rejectPdf && file === 'pdf') {
        return route.abort();
      }
    }
    await route.continue();
  };
  await page.route(selectedDeviceMediaRoute, track);
  const open = async () => {
    await keep.click();
    await dialog.waitFor();
  };
  const save = () =>
    dialog.getByRole('button', { name: 'Keep files', exact: true }).click();
  const done = () => dialog.getByRole('button', { name: 'Done' }).click();
  try {
    await open();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    assert(requested.length === 0, 'canceling cannot read server files');
    await open();
    await save();
    await receipts
      .getByText('Available offline: 1. Could not save: 1.')
      .waitFor();
    await done();
    rejectPdf = false;
    await open();
    await save();
    await receipts
      .getByText('Available offline: 2. Could not save: 0.')
      .waitFor();
    if (screenshots) {
      await page.screenshot({
        path: join(screenshots, 'receipt.png'),
        animations: 'disabled',
      });
    }
    await done();
    assert(
      requested.join(',') === 'png,pdf,pdf',
      'only missing selected files fetched'
    );
    assert(
      (await page
        .getByRole('button', { name: /Remove device copy ·/ })
        .count()) === 2,
      'both existing media controls received the committed copies'
    );
  } finally {
    await page.unroute(selectedDeviceMediaRoute, track);
  }
  await verifySelectedCopiesOffline();
  for (const name of ['cat.png', 'plan.pdf']) {
    await page
      .getByRole('button', { name: `Remove device copy · ${name}` })
      .click();
    await page
      .getByRole('button', { name: `Keep on this device · ${name}` })
      .waitFor();
  }
  console.log(
    '[archive-device-copy] selected files, partial retry and offline reload verified'
  );
};

const verifyOperatorDeviceSelection = async () => {
  const readId = 'read:facebook:thread1';
  await store.put({
    id: readId,
    tokens: ['read', 'facebook', 'thread1'],
    kind: 'read',
    source: 'facebook',
    chat: 'thread1',
    unreadCount: 1,
  });
  await page.goto(`${base}/#/operator`);
  const card = page.locator('.operator-card');
  await card
    .getByText('look at this', { exact: true })
    .click({ button: 'right' });
  await page.locator('[role="menu"] [data-action="select"]').click();
  await card.locator('[data-action="keep-files"]').click();
  const dialog = page.locator('[data-dialog="keep-selected-files"]');
  await dialog.getByRole('button', { name: 'Keep files', exact: true }).click();
  await dialog.getByText('Available offline: 1. Could not save: 0.').waitFor();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await card
    .getByRole('button', { name: 'Remove device copy · cat.png' })
    .waitFor();
  assert(
    (await store.get(readId)).unreadCount === 1,
    'placement preserves Operator unread work'
  );
  await card.locator('.selection-top [data-action="clear"]').click();
  await card
    .getByRole('button', { name: 'Remove device copy · cat.png' })
    .click();
  await card
    .getByRole('button', { name: 'Keep on this device · cat.png' })
    .waitFor();
  console.log(
    '[archive-device-copy] Operator selection saved a file without marking the chat read'
  );
};

const verifyArchiveServerRestore = async () => {
  const file = 'cat.png';
  const media = `/api/media/facebook/${pngHash}.png`;
  const stored = join(dir, media.slice('/api/'.length));
  const original = await readFile(stored);
  await page
    .getByRole('button', { name: `Keep on this device · ${file}` })
    .click();
  await page
    .getByRole('button', { name: `Remove device copy · ${file}` })
    .waitFor();
  await page.goto(`${base}/#/settings`);
  await page.locator('[data-action="device-files-open"]').click();
  await resizeAndAssertViewportFits(page, { width: 390, height: 844 });
  const library = page.locator('[data-archive-device-library]');
  const selection = library.getByRole('checkbox', { name: `Select ${file}` });
  const copy = library.getByRole('button', {
    name: 'Copy to server',
    exact: true,
  });
  await selection.check();
  const screenshots = process.env.ARCHIVE_DEVICE_SERVER_RESTORE_SCREENSHOTS;
  const screenshot = (target, phase) =>
    screenshots &&
    target.screenshot({
      path: join(screenshots, `${phase}.png`),
      animations: 'disabled',
    });
  if (process.env.ARCHIVE_DEVICE_SERVER_RESTORE_PARENT === '1') {
    assert(
      (await copy.count()) === 0,
      'parent library cannot restore files onto a server'
    );
    await screenshot(library, 'before');
    return;
  }
  await copy.waitFor({ timeout: 5000 });
  await screenshot(library, 'after');
  await rm(stored);
  assert(
    (await fetch(`${base}${media}`)).status === 404,
    'fixture server lacks the file'
  );

  const target = '**/api/archive/upload?source=device-attachments';
  let submissions = 0;
  const count = (route) => {
    if (route.request().method() === 'POST') {
      submissions += 1;
    }
    return route.continue();
  };
  await page.route(target, count);
  const dialog = page.getByRole('dialog', { name: 'Copy to server' });
  try {
    await copy.click();
    await dialog
      .getByText(`Copy 1 selected file to ${base}?`, { exact: false })
      .waitFor();
    await screenshot(page, 'confirm');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert(
      submissions === 0 && (await selection.isChecked()),
      'cancel keeps the selection and sends no file'
    );
    await copy.click();
    await dialog.getByRole('button', { name: 'Copy to server' }).click();
    await library
      .getByText('Available on the server: 1. Could not save: 0.')
      .waitFor({ timeout: 5000 });
    await screenshot(page, 'receipt');
    assert(submissions === 1, 'one confirmed restore submission');
    const response = await fetch(`${base}${media}`);
    assert(
      response.ok && original.equals(Buffer.from(await response.arrayBuffer())),
      'server serves the exact restored file'
    );
    await library.getByRole('button', { name: `Download · ${file}` }).waitFor();
  } finally {
    await page.unroute(target, count);
  }
  await library
    .getByRole('button', { name: `Remove device copy · ${file}` })
    .click();
  await page.locator('[data-action="remove-device-file-yes"]').click();
  await library.getByText('No saved files on this page.').waitFor();
  await page.goto(`${base}/#chat=facebook%3Athread1`);
  console.log(
    '[archive-device-copy] confirmed exact server placement and retained local copy'
  );
};

const verifyArchiveMedia = async () => {
  if (process.env.ARCHIVE_DEVICE_COPY_DEBUG === '1') {
    await page.addInitScript(() => {
      globalThis.metaSovereignDebug = true;
    });
    page.on('console', (message) => {
      if (message.text().includes('archive-device-copy')) {
        console.log(message.text());
      }
    });
  }
  await page.addInitScript(
    ({ key, version }) =>
      globalThis.localStorage.setItem(
        key,
        JSON.stringify({ off: true, v: version })
      ),
    { key: TUTORIAL_STORAGE_KEY, version: TUTORIAL_VERSION }
  );
  await page.goto(`${base}/`);
  await page.locator('[data-chat="facebook:thread1"]').click();

  // The stored picture loads from the media route.
  const image = page.locator('img[data-archive-image]');
  await image.waitFor({ timeout: 15000 });
  await until(
    () => image.evaluate((img) => img.complete && img.naturalWidth === 1),
    'archive picture loaded'
  );
  const src = await image.getAttribute('src');
  assert(
    src.includes(`/api/media/facebook/${pngHash}.png`),
    `picture comes from the media route: ${src}`
  );

  // The reaction: emoji, count, and who in the title.
  const reaction = page.locator('.bubble-reaction', { hasText: '👍' });
  await reaction.waitFor({ timeout: 10000 });
  assert((await reaction.innerText()).includes('2'), 'reaction count');
  assert(
    (await reaction.getAttribute('title')) === 'Anna, Bob',
    'reaction actors in the title'
  );

  // The PDF is a chip with its name and size, served as a download.
  const chip = page.locator('a[data-archive-file]', { hasText: 'plan.pdf' });
  await chip.waitFor({ timeout: 10000 });
  const label = await chip.innerText();
  assert(
    label.includes('plan.pdf') && label.includes('3.0 KB'),
    `file chip: ${label}`
  );
  const served = await page.evaluate(
    async (href) => {
      const got = await fetch(href);
      return [got.headers.get('content-disposition'), await got.text()];
    },
    await chip.getAttribute('href')
  );
  assert(served[0].startsWith('attachment'), `disposition: ${served[0]}`);
  assert(served[1].startsWith('%PDF'), 'file bytes');

  // The file that was never imported is a chip, not a broken picture.
  const missing = page.locator('[data-archive-missing]');
  await missing.waitFor({ timeout: 10000 });
  assert((await missing.innerText()).includes('lost.jpg'), 'missing chip name');
  assert(
    (await page.locator('img[data-archive-image]').count()) === 1,
    'one picture'
  );

  if (process.env.ARCHIVE_DEVICE_SERVER_RESTORE_ONLY === '1') {
    await verifyArchiveServerRestore();
    return;
  }
  if (process.env.ARCHIVE_DEVICE_COPY_ONLY !== '1') {
    await verifySelectedDeviceCopies();
    if (process.env.ARCHIVE_DEVICE_SELECTION_PARENT !== '1') {
      await verifyOperatorDeviceSelection();
      await page.goto(`${base}/#chat=facebook%3Athread1`);
    }
    if (process.env.ARCHIVE_DEVICE_SELECTION_ONLY === '1') {
      return;
    }
    await verifyArchiveServerRestore();
    await page.setViewportSize({ width: 1280, height: 900 });
  }
  await verifyDeviceCopy(image);
  if (process.env.ARCHIVE_DEVICE_COPY_ONLY === '1') {
    return;
  }

  // R-Z23: a zip picked in the import box goes to the server's importer.
  const thread = 'your_facebook_activity/messages/inbox/bob_Q1';
  const zip = zipOf([
    [
      `${thread}/message_1.json`,
      JSON.stringify({
        participants: [{ name: 'Bob' }, { name: 'Me' }],
        title: 'Bob',
        thread_path: 'inbox/bob_Q1',
        messages: [
          {
            sender_name: 'Bob',
            timestamp_ms: 1700000000000,
            content: 'zip hi',
          },
          { sender_name: 'Me', timestamp_ms: 1700000001000, content: 'zip yo' },
        ],
      }),
      8,
    ],
  ]);
  await page.click('button[data-view="connections"]');
  const open =
    'article[data-provider-id="facebook"] button[data-action="open-connection-detail"]';
  await page.waitForSelector(open, { timeout: 10000 });
  await page.click(open);
  const detail = page.locator('#conn-facebook');
  await detail.waitFor({ timeout: 10000 });
  const manual = detail.locator('[data-action="connection-mode-manual"]');
  if ((await manual.count()) > 0) {
    await manual.click();
  }
  const picker = detail.locator('input[data-action="archive-file"]');
  await picker.waitFor({ state: 'attached', timeout: 10000 });
  await picker.setInputFiles({
    name: 'facebook-export.zip',
    mimeType: 'application/zip',
    buffer: zip,
  });
  await until(
    () =>
      detail.evaluate((node) =>
        /facebook-export\.zip: 2 /.test(node.textContent)
      ),
    'zip imported through the upload route'
  );
  const stored = await store.query((l) => /^zip (hi|yo)$/.test(l.body ?? ''));
  assert(stored.length === 2, `zip messages stored: ${stored.length}`);
  assert(
    stored.every((l) => l.source === 'facebook'),
    'zip read as Facebook'
  );
  await verifyManualArchives(detail);
};

await finish(async () => {
  const focused = ['COPY', 'SELECTION', 'SERVER_RESTORE'].some(
    (group) => process.env[`ARCHIVE_DEVICE_${group}_ONLY`] === '1'
  );
  const manual = process.env.ARCHIVE_DEVICE_PLACEMENT_ONLY === '1';
  const automatic = process.env.ARCHIVE_DEVICE_AUTOMATIC_ONLY === '1';
  if (!focused && !automatic) {
    await verifyArchiveDevicePlacement({ page, base, dir, isolateDiscovery });
  }
  if (!focused && !manual) {
    await verifyArchivePlacementPolicy({ page, base, dir, isolateDiscovery });
  }
  if (!manual && !automatic) {
    await verifyArchiveMedia();
  }
});

await rm(dir, { recursive: true, force: true });

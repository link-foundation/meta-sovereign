// Real local recovery files and production Lino API; isolated memory store,
// temporary archive folder and no accounts. Both engines are checked in CI.
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createMemoryStore } from '../src/storage/universal.js';
import { restoreBackup } from '../src/storage/backup.js';
import { assert, fulfil, openChatApp } from './helpers/e2e-chat.mjs';
import { resizeAndAssertViewportFits } from './helpers/e2e-viewport.mjs';
import { verifyDeviceRestore } from './helpers/e2e-backup-upload.mjs';
import { verifyLocalRecovery } from './helpers/e2e-backup-local.mjs';
import { verifyConnectedRecoveryCopy } from './helpers/e2e-backup-connected-copy.mjs';

const evidence = process.env.BACKUP_DOWNLOAD_EVIDENCE;
const parentBundle = process.env.BACKUP_DOWNLOAD_PARENT_BUNDLE;
const uploadEvidence = process.env.BACKUP_UPLOAD_EVIDENCE;
const uploadParent = process.env.BACKUP_UPLOAD_PARENT_BUNDLE;
const localParent = process.env.BACKUP_LOCAL_PARENT_BUNDLE;
const localEvidence = process.env.BACKUP_LOCAL_EVIDENCE;
const localRestoreParent = process.env.BACKUP_LOCAL_RESTORE_PARENT_BUNDLE;
const localRestoreEvidence = process.env.BACKUP_LOCAL_RESTORE_EVIDENCE;
const copyParent = process.env.BACKUP_CONNECTED_COPY_PARENT_BUNDLE;
const copyEvidence = process.env.BACKUP_CONNECTED_COPY_EVIDENCE;

const store = createMemoryStore();
const original = {
  id: 'note:recovery',
  tokens: ['note'],
  body: 'Restore this local note',
};
await store.put(original);
const { page, base, until, finish } = await openChatApp('backup', {
  store,
  fileBackups: true,
});
const status = page.locator('[data-backup-status]');
const hours = page.locator('[data-field="backup-hours"]');
const text = page.locator('[data-field="backup-text"]');
const binary = page.locator('[data-field="backup-binary"]');
const save = page.locator('[data-action="backup-save"]');
const create = page.locator('[data-action="backup-create"]');

const verifyPortableDownloads = async () => {
  const rows = page.locator('[data-backup-file]');
  await resizeAndAssertViewportFits(page, { width: 390, height: 844 });
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    await rows.last().scrollIntoViewIfNeeded();
    await page.screenshot({
      path: path.join(evidence, parentBundle ? 'before.png' : 'after.png'),
    });
  }
  assert(
    (await page.locator('[data-action="backup-download"]').count()) === 2,
    'both independent dumps offer downloads'
  );
  assert(
    (await rows
      .filter({ hasText: 'Recovery archive' })
      .getByRole('button', { name: 'Download', exact: true })
      .count()) === 0,
    'the existing archive has no dump download action'
  );
  const copies = new Map();
  for (const format of ['Text', 'Binary']) {
    const row = rows.filter({ hasText: `${format} Lino dump` });
    const button = row.getByRole('button', { name: 'Download', exact: true });
    const downloading = page.waitForEvent('download', { timeout: 10_000 });
    await button.click();
    const file = await downloading;
    copies.set(format, file);
    assert(
      file.suggestedFilename() === (await row.getAttribute('data-backup-file')),
      'download preserves the recovery filename'
    );
    const recovered = createMemoryStore();
    const restored = await restoreBackup(recovered, await file.path());
    const noteRestored =
      (await recovered.get(original.id))?.body === original.body;
    console.log(
      '[backup-download]',
      JSON.stringify({ format, restored, noteRestored })
    );
    assert(
      restored >= 1 && noteRestored,
      `${format} download recovers the original record in a fresh store`
    );
    await until(
      async () => (await status.textContent()).includes('download started'),
      'the download status describes browser handoff'
    );
  }
  if (evidence) {
    await page.screenshot({
      path: path.join(evidence, 'receipt.png'),
    });
  }
  return copies;
};

const verifyMissingDump = async () => {
  await page.route('**/api/backups/file?*', (route) =>
    route.fulfill({ status: 404 })
  );
  await page
    .locator('[data-backup-file]')
    .filter({ hasText: 'Binary Lino dump' })
    .getByRole('button', { name: 'Download', exact: true })
    .click();
  await until(
    async () => (await status.textContent()).includes('Could not download'),
    'a missing dump stays a download failure'
  );
  await page.unroute('**/api/backups/file?*');
};

await finish(async () => {
  if (
    localParent ||
    localRestoreParent ||
    process.env.BACKUP_LOCAL_ONLY === '1'
  ) {
    await verifyLocalRecovery({
      page,
      base,
      until,
      parent: localParent,
      evidence: localEvidence,
      restoreParent: localRestoreParent,
      restoreEvidence: localRestoreEvidence,
    });
    return;
  }
  if (parentBundle || uploadParent) {
    await page.route(/\/app\.min\.js(?:\?|$)/, (route) =>
      route.fulfill({
        path: parentBundle || uploadParent,
        contentType: 'text/javascript',
      })
    );
  }
  await page.goto(`${base}/#backup`);
  await hours.waitFor({ timeout: 10_000 });
  assert((await hours.inputValue()) === '24', 'daily default');
  assert(
    (await text.isChecked()) && (await binary.isChecked()),
    'both formats by default'
  );
  await hours.fill('0');
  await page.locator('[data-field="backup-retention"]').fill('1');
  await text.uncheck();
  await save.click();
  await until(
    async () => (await status.textContent()).includes('settings saved'),
    'settings saved'
  );
  await page.reload();
  await hours.waitFor();
  assert(
    (await hours.inputValue()) === '0',
    'disabled schedule survives reload'
  );
  assert(
    !(await text.isChecked()) && (await binary.isChecked()),
    'saved formats survive reload'
  );
  await text.check();
  await save.click();
  await until(
    async () => (await status.textContent()).includes('settings saved'),
    'both formats saved'
  );
  await create.click();
  await until(
    async () =>
      (await status.textContent()).includes(
        '2 independent recovery dumps verified'
      ),
    'actual files verified'
  );
  await until(
    async () => (await page.locator('[data-backup-file]').count()) === 3,
    'archive and both dumps listed'
  );
  await verifyConnectedRecoveryCopy({
    page,
    base,
    store,
    note: original,
    parent: copyParent,
    evidence: copyEvidence,
  });
  if (copyParent || process.env.BACKUP_CONNECTED_COPY_ONLY === '1') {
    return;
  }
  const copies = await verifyPortableDownloads();
  await verifyDeviceRestore({
    page,
    base,
    until,
    status,
    copies,
    store,
    original,
    evidence: uploadEvidence,
    parentBundle: uploadParent,
  });
  await verifyMissingDump();
  await store.put({ ...original, body: 'changed after backup' });
  const dump = page
    .locator('[data-backup-file]')
    .filter({ hasText: 'Binary Lino dump' });
  await dump.getByRole('button', { name: 'Restore', exact: true }).click();
  assert(
    (await store.get(original.id)).body === 'changed after backup',
    'nothing written before confirmation'
  );
  await page.locator('[data-action="backup-restore-yes"]').click();
  await until(
    async () => (await status.textContent()).includes('Restored'),
    'restore confirmed'
  );
  assert(
    (await store.get(original.id)).body === original.body,
    'binary dump really restores'
  );
  await page.route('**/api/backups', (route) =>
    route.request().method() === 'POST'
      ? fulfil(route, { ok: false, error: 'Recovery fixture refusal' }, 500)
      : route.continue()
  );
  await create.click();
  await until(
    async () =>
      (await status.textContent()).includes('Recovery fixture refusal'),
    'server refusal remains visible'
  );
  assert(
    !(await status.textContent()).includes('Backup verified'),
    'refusal never claims success'
  );
  await page.route('**/api/backups/settings', (route) =>
    fulfil(route, { available: false })
  );
  await page.reload();
  await page
    .getByText('File backups require a connected server', { exact: false })
    .waitFor();
  assert(
    (await create.count()) === 0,
    'unsupported server does not offer file operations'
  );
  await verifyLocalRecovery({
    page,
    base,
    until,
    evidence: localEvidence,
    restoreEvidence: localRestoreEvidence,
  });
});

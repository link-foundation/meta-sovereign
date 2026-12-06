import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { assert } from './e2e-chat.mjs';
import { resizeAndAssertViewportFits } from './e2e-viewport.mjs';

const destination = [
  { id: 'note:destination', body: 'Keep my other local note' },
  { id: 'secret:offline', value: 'Keep the destination credential' },
  { id: 'note:deleted', body: 'Old payload', vc: { fixture: 1 } },
];

export const verifyLocalRestore = async ({
  page,
  until,
  accessRoot,
  openDestination,
  downloads,
  evidence,
  parent,
}) => {
  const status = page.locator('[data-backup-status]');
  const button = page.locator('[data-action="backup-restore-device"]');
  const input = page.locator('[data-field="backup-restore-device"]');
  const yes = page.locator('[data-action="backup-restore-device-yes"]');
  const no = page.locator('[data-action="backup-restore-device-no"]');
  await openDestination(destination);
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    const dismiss = page.locator('[data-action="web-mode-dismiss"]');
    if (await dismiss.isVisible()) {
      await dismiss.click();
    }
    await resizeAndAssertViewportFits(page, { width: 390, height: 844 });
    await page.screenshot({
      path: path.join(evidence, parent ? 'before.png' : 'after.png'),
    });
  }
  assert(
    (await button.count()) === 1,
    'offline Backup offers restore into this app installation'
  );
  const binary = await readFile(downloads.get('binary'));
  const selected = {
    name: 'recovery-offline.lino.bin',
    mimeType: 'application/octet-stream',
    buffer: binary,
  };
  await input.setInputFiles(selected);
  await page
    .getByText(
      'Restore “recovery-offline.lino.bin” into this app installation?',
      { exact: false }
    )
    .waitFor();
  if (evidence) {
    await page.screenshot({ path: path.join(evidence, 'confirm.png') });
  }
  const untouched = JSON.stringify(await accessRoot());
  await no.click();
  assert(
    JSON.stringify(await accessRoot()) === untouched,
    'cancel leaves the browser root untouched'
  );
  await input.setInputFiles({ ...selected, buffer: binary.subarray(0, -1) });
  await yes.click();
  await until(
    async () =>
      (await status.textContent()).includes(
        'could not be verified and saved here'
      ),
    'the selected truncated file is refused'
  );
  assert(
    JSON.stringify(await accessRoot()) === untouched,
    'failed verification leaves the browser root untouched'
  );
  for (const [format, filePath] of downloads) {
    await openDestination(destination);
    await input.setInputFiles(filePath);
    await yes.click();
    await until(
      async () => (await status.textContent()).includes('Restored 2 records.'),
      'both records are durably restored'
    );
    const records = new Map(
      (await accessRoot()).map((record) => [record.id, record])
    );
    assert(
      records.get('note:offline-recovery')?.body ===
        'A device note saved without a server',
      'actual destination storage contains the imported note'
    );
    assert(
      records.get('note:destination')?.body === destination[0].body,
      'unrelated destination data remains'
    );
    assert(
      records.get('secret:offline')?.value === destination[1].value,
      'the destination secret remains'
    );
    assert(
      records.get('note:deleted')?.__msSyncDeleted === 1,
      'the imported tombstone wins over the older payload'
    );
    console.log(
      '[backup-local-restore]',
      JSON.stringify({ format, records: 2, destinationSecretPreserved: true })
    );
  }
  if (evidence) {
    await page.screenshot({ path: path.join(evidence, 'receipt.png') });
  }
};

import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { assert } from './e2e-chat.mjs';

export const verifyDeviceRestore = async ({
  page,
  base,
  until,
  status,
  copies,
  store,
  original,
  evidence,
  parentBundle,
}) => {
  const pick = page.getByRole('button', {
    name: 'Restore from device',
    exact: true,
  });
  const input = page.locator('[data-field="backup-restore-device"]');
  const confirmation = page.getByRole('dialog', {
    name: 'Restore from device',
  });
  const pending = { ...original, body: 'Owner value before device restore' };
  const capture = async (label) => {
    if (evidence) {
      await mkdir(evidence, { recursive: true });
      await page.screenshot({ path: path.join(evidence, `${label}.png`) });
    }
  };
  if (evidence) {
    await status.evaluate((element) =>
      element.scrollIntoView({ block: 'center' })
    );
    await capture(parentBundle ? 'before' : 'after');
  }
  assert(
    (await pick.count()) === 1,
    'a connected workspace offers device restore'
  );
  let uploaded = 0;
  const route = '**/api/archive/upload?source=recovery-dump';
  await page.route(route, (exchange) => {
    if (exchange.request().method() === 'POST') {
      uploaded += 1;
    }
    return exchange.continue();
  });
  try {
    const select = (name, buffer) =>
      input.setInputFiles({
        name,
        mimeType: 'application/octet-stream',
        buffer,
      });
    let expectedUploads = 0;
    for (const [format, file] of copies) {
      const name = file.suggestedFilename();
      const bytes = await readFile(await file.path());
      await store.put(pending);
      await select(name, bytes);
      assert(
        (await confirmation.textContent()).includes(name),
        'confirmation shows exact filename'
      );
      assert(
        (await confirmation.textContent()).includes(base),
        'confirmation shows exact destination'
      );
      if (format === 'Text') {
        await capture('confirm');
        await confirmation.getByRole('button', { name: 'Cancel' }).click();
        assert(uploaded === 0, 'cancel leaves the dump on the device');
        assert(
          (await store.get(original.id)).body === pending.body,
          'cancel leaves the target unchanged'
        );
        await select(name, bytes);
      }
      await confirmation
        .getByRole('button', { name: 'Restore', exact: true })
        .click();
      expectedUploads += 1;
      await until(
        async () => (await status.textContent()).includes('Restored'),
        'device restore confirmed'
      );
      assert(
        uploaded === expectedUploads,
        'one upload for each confirmed restore'
      );
      assert(
        (await store.get(original.id)).body === original.body,
        'uploaded dump restored original record'
      );
    }
    await status.evaluate((element) =>
      element.scrollIntoView({ block: 'center' })
    );
    await capture('receipt');
    const binary = copies.get('Binary');
    const bytes = await readFile(await binary.path());
    await store.put(pending);
    await select(binary.suggestedFilename(), bytes.subarray(0, -1));
    await confirmation
      .getByRole('button', { name: 'Restore', exact: true })
      .click();
    await until(
      async () =>
        (await status.textContent()).includes(
          'could not restore the recovery dump'
        ),
      'truncated dump remains refused'
    );
    assert(
      (await store.get(original.id)).body === pending.body,
      'a truncated file leaves target unchanged'
    );
    console.log(
      '[backup-upload]',
      JSON.stringify({
        uploaded,
        formats: [...copies.keys()],
        truncatedRefused: true,
        cancelUploaded: false,
      })
    );
  } finally {
    await page.unroute(route);
  }
  await page.route(route, (exchange) => exchange.fulfill({ status: 404 }));
  await page.reload();
  await page.locator('[data-field="backup-hours"]').waitFor();
  assert((await pick.count()) === 0, 'older servers hide device restore');
  await page.unroute(route);
};

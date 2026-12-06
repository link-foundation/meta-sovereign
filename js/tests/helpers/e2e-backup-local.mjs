import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  CURRENT_SCHEMA,
  schemaLink,
} from '../../src/storage/migrations/index.js';
import { scanRecoveryDump } from '../../src/storage/recovery-dump.js';
import { restoreBackup } from '../../src/storage/backup.js';
import { createMemoryStore } from '../../src/storage/universal.js';
import { assert } from './e2e-chat.mjs';
import { resizeAndAssertViewportFits } from './e2e-viewport.mjs';

const note = {
  id: 'note:offline-recovery',
  body: 'A device note saved without a server',
  vc: { fixture: 1 },
};

const seedBrowserRoot = (page, version) =>
  page.evaluate(
    (links) =>
      new Promise((resolve, reject) => {
        const request = globalThis.indexedDB.open('meta-sovereign', 1);
        request.onupgradeneeded = () =>
          request.result.createObjectStore('snapshot');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const write = db.transaction('snapshot', 'readwrite');
          write.objectStore('snapshot').put({ links }, 'current');
          write.oncomplete = () => {
            db.close();
            resolve();
          };
          write.onerror = () => {
            db.close();
            reject(write.error);
          };
        };
      }),
    [
      schemaLink({ version }),
      note,
      { id: 'secret:offline', value: 'sample-credential-excluded' },
      { id: 'note:deleted', __msSyncDeleted: 1, vc: { fixture: 2 } },
    ]
  );

export const verifyLocalRecovery = async ({
  page,
  base,
  until,
  parent,
  evidence,
}) => {
  const requestedBackups = [];
  const seed = `${base}/__backup_fixture__`;
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.href === seed) {
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html>',
      });
    }
    if (url.origin !== base || url.pathname.startsWith('/api/')) {
      if (url.pathname.startsWith('/api/backups')) {
        requestedBackups.push(url.pathname);
      }
      return route.fulfill({ status: 404 });
    }
    if (parent && url.pathname === '/app.min.js') {
      return route.fulfill({ path: parent, contentType: 'text/javascript' });
    }
    return route.continue();
  });
  await page.goto(seed);
  await seedBrowserRoot(page, CURRENT_SCHEMA);
  await page.goto(`${base}/#backup`);
  const status = page.locator('[data-backup-status]');
  await status.waitFor({ state: 'attached', timeout: 10_000 });
  await resizeAndAssertViewportFits(page, { width: 390, height: 844 });
  if (evidence) {
    await mkdir(evidence, { recursive: true });
    const dismiss = page.locator('[data-action="web-mode-dismiss"]');
    if (await dismiss.isVisible()) {
      await dismiss.click();
    }
    await page.screenshot({
      path: path.join(evidence, parent ? 'before.png' : 'after.png'),
    });
  }
  const buttons = page.locator('[data-action^="backup-local-download-"]');
  assert(
    (await buttons.count()) === 2,
    'offline Backup offers both local Lino formats'
  );
  assert(
    (await page.locator('[data-action="backup-create"]').count()) === 0,
    'offline Backup hides server scheduling and file creation'
  );
  for (const format of ['text', 'binary']) {
    const downloading = page.waitForEvent('download', { timeout: 10_000 });
    await page
      .locator(`[data-action="backup-local-download-${format}"]`)
      .click();
    const file = await downloading;
    assert(
      file
        .suggestedFilename()
        .endsWith(format === 'text' ? '.lino' : '.lino.bin'),
      'the local dump uses the corresponding Lino filename'
    );
    const filePath = await file.path();
    const checked = await scanRecoveryDump(filePath);
    const store = createMemoryStore();
    const restored = await restoreBackup(store, filePath);
    assert(
      checked.format === format && restored === 2,
      'the server verifies and restores the local dump'
    );
    assert(
      (await store.get(note.id)).body === note.body,
      'the local note survived the transfer'
    );
    assert(
      (await store.get('note:deleted')).__msSyncDeleted === 1,
      'a causal deletion survived the transfer'
    );
    assert(
      (await store.get('secret:offline')) === null,
      'the local secret was excluded'
    );
    await until(
      async () => (await status.textContent()).includes('download started'),
      'the browser reports the local download handoff'
    );
    console.log(
      '[backup-local]',
      JSON.stringify({
        format,
        restored,
        secretsExcluded: checked.trailer.secretsExcluded,
      })
    );
  }
  if (evidence) {
    await page.screenshot({ path: path.join(evidence, 'receipt.png') });
  }
  assert(
    requestedBackups.length === 0,
    'local download uses no server backup endpoints'
  );
  await page.goto(seed);
  await seedBrowserRoot(page, CURRENT_SCHEMA + 1);
  await page.goto(`${base}/#backup`);
  await status.waitFor({ state: 'attached', timeout: 10_000 });
  assert(
    (await buttons.count()) === 0,
    'newer data in a protected store offers no empty scratch dump'
  );
};

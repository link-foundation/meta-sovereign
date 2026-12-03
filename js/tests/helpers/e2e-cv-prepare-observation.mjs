import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvPrepareBrowserFixture } from '../../../experiments/issue-56/cv-prepare-browser-fixture.mjs';

export const verifyCvPreparationObservation = async (
  browser,
  { before = false, screenshots } = {}
) => {
  const f = await cvPrepareBrowserFixture(browser);
  const { page, provider } = f;
  const panel = page.locator('[data-cv-preparation]');
  const state = (value) =>
    panel.locator(`[data-cv-preparation-state="${value}"]`);
  const start = () =>
    panel.locator('[data-cv-prepare-change="en:about"]').click();
  const select = () => panel.locator('[data-cv-prepare-observe-save]').check();
  const count = () => provider.evaluate(() => globalThis.fixtureSaves);
  const shot = async (name) => {
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await panel.screenshot({ path: join(screenshots, `${name}.png`) });
    }
  };
  try {
    await page.setViewportSize({ width: 430, height: 900 });
    await page.goto(`${f.base}/#/cv`);
    if (before) {
      await start();
      await state('prepared').waitFor();
      await shot('before');
      return;
    }
    await select();
    await start();
    await state('awaiting-save').waitFor({ timeout: 8000 });
    await provider.locator('[data-qa="resume-partial-edit-cancel"]').click();
    await state('owner-cancelled').waitFor({ timeout: 8000 });
    assert.equal(await count(), 0);
    await f.open();

    await start();
    await state('awaiting-save').waitFor({ timeout: 8000 });
    assert.equal(
      await provider.locator('textarea').inputValue(),
      f.change.after
    );
    assert.equal(await count(), 0);
    assert.equal(f.exportReads(), 0);
    await shot('awaiting');

    const edited = `${f.change.after}\nOwner reviewed this biography.`;
    await provider.locator('textarea').fill(edited);
    await provider.locator('[data-qa="resume-partial-edit-save"]').click();
    await state('saved').waitFor({ timeout: 8000 });
    const verified = state('saved').locator('[data-cv-prepare-verified]');
    assert.equal(
      await verified.textContent(),
      'The export contains your final edits.'
    );
    assert.equal(await count(), 1);
    assert.ok(f.exportReads() > 0);
    const snapshots = await f.runtimeStore.get('jobs-cv-snapshots:jobs');
    assert.equal(
      snapshots.snapshots.find((row) => row.hash === f.change.hash).cv.about,
      edited
    );
    await page.reload();
    await state('saved').waitFor({ timeout: 5000 });
    await shot('after');

    const attachments = f.counters.attached;
    await start();
    await state('failed').waitFor({ timeout: 8000 });
    assert.match(
      await state('failed').textContent(),
      /jobs-technology-cv-refresh/u
    );
    assert.equal(f.counters.attached, attachments);
    assert.equal(await count(), 1);
    assert.equal(f.counters.attached, f.counters.detached);
    assert.deepEqual(f.errors, []);
    return {
      trustedSaves: 1,
      savedExportReads: f.exportReads(),
      resourcesDrained: true,
    };
  } finally {
    await f.close();
  }
};

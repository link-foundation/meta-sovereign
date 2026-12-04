import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvCreatedWorkplaceBrowserFixture } from '../../../experiments/issue-56/cv-created-workplace-browser-fixture.mjs';
import { cvWorkplaceListHtml } from '../../../experiments/issue-56/cv-created-workplace-fixture.mjs';
import { readCvWorkplaceListDocument } from '../../src/jobs/cv-workplace-created.js';

export const verifyCvCreatedWorkplaceButtons = async (browser) => {
  const fixture = await cvCreatedWorkplaceBrowserFixture(browser, {
    buttons: true,
  });
  const { page, provider, store, createdCounters } = fixture;
  const panel = page.locator('[data-cv-save-watch]');
  const state = (name) => panel.locator(`[data-cv-watch-state="${name}"]`);
  const action = (name) => panel.locator(`[data-cv-watch-action="${name}"]`);
  const before = process.env.CV_BUTTON_IDS_BEFORE === '1';
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${fixture.base}/#/cv`);
    await action('start').click();
    await state('watching').waitFor();
    assert.equal(provider.url(), fixture.url);
    assert.equal(createdCounters.ownerSaves, 0);
    await provider.locator('textarea').fill('Owner created this workplace');
    await provider.locator('[data-qa="profile-layout-save-button"]').click();
    await state(before ? 'not-saved' : 'saved').waitFor();
    const saved = await store.get('jobs-cv-snapshots:jobs');
    if (before) {
      assert.equal(saved, null);
    } else {
      assert.equal(saved.snapshots[0].workplace.recordId, '987');
      assert.equal(
        saved.snapshots[0].cv.jobs[0].description,
        'Owner created this workplace'
      );
      assert.equal(
        saved.snapshots[0].cv.jobs[1].description,
        'Original description'
      );
      assert.equal(saved.snapshots[1].workplace.checked, false);
      await page.reload();
      await state('saved').waitFor();
      assert.equal(createdCounters.lists, 2);
      assert.equal(createdCounters.records, 1);
    }
    const directory = process.env.CV_BUTTON_IDS_SCREENSHOTS;
    if (directory) {
      await mkdir(directory, { recursive: true });
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(directory, before ? 'before.png' : 'after.png'),
      });
    }
    const list = cvWorkplaceListHtml(['123', '987'], { buttons: true });
    const read = (html) => provider.evaluate(readCvWorkplaceListDocument, html);
    assert.deepEqual(await read(list), before ? null : ['123', '987']);
    const malformed = [
      list.replace('article data-qa=', 'article hidden data-qa='),
      list.replace(
        'button data-qa="edit-experience-button-123"',
        'button disabled data-qa="edit-experience-button-123"'
      ),
      list.replace('edit-experience-button-987', 'edit-experience-button-123'),
      list.replace(
        'edit-experience-button-987',
        'edit-experience-button-other'
      ),
      list.replace('profile-experience-company-card', 'unknown-card'),
      list.replace(
        '</main>',
        '<article data-qa="profile-experience-company-card">Loading workplace</article></main>'
      ),
      list.replace('</article>', '<button>Edit</button></article>'),
      cvWorkplaceListHtml(['123']).replace(
        '/experience/123"',
        '/experience/987"'
      ),
    ];
    if (!before) {
      for (const html of malformed) {
        assert.equal(await read(html), null);
      }
      await verifyGroupedPositionList(read);
    }
    assert.equal(
      await provider.evaluate(
        () => globalThis.inertNewRecordScriptExecuted ?? false
      ),
      false
    );
    assert.equal(createdCounters.ownerSaves, 1);
    await action('stop').click();
    await state('stopped').waitFor();
    assert.deepEqual(fixture.errors, []);
    return {
      ownerSaves: 1,
      verifiedSaves: Number(!before),
      refusals: before ? 0 : malformed.length,
    };
  } finally {
    await fixture.close();
  }
};

const verifyGroupedPositionList = async (read) => {
  const grouped = cvWorkplaceListHtml(['123', '987'], { grouped: true });
  assert.deepEqual(await read(grouped), ['123', '987']);
  const invalid = [
    grouped.replace(
      /<button data-qa="edit-experience-button-987">.*?<\/button>/u,
      ''
    ),
    grouped.replace(/<h3 data-qa="position-title">Position 987<\/h3>/u, ''),
    grouped.replace(
      '<h3 data-qa="position-title">Position 987',
      '<h3 hidden data-qa="position-title">Position 987'
    ),
    grouped.replace('</section><section>', ''),
    grouped.replace(
      '</main>',
      '<button data-qa="profile-experience-viewAll">View all</button></main>'
    ),
  ];
  for (const html of invalid) {
    assert.equal(await read(html), null);
  }
};

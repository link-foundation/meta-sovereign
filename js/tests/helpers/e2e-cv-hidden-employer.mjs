import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { cvWorkplaceBrowserFixture } from '../../../experiments/issue-56/cv-workplace-browser-fixture.mjs';

export const verifyCvHiddenEmployer = async (browser) => {
  const fixture = await cvWorkplaceBrowserFixture(browser, {
    hiddenEmployer: true,
  });
  const { page, provider, store } = fixture;
  const panel = page.locator('[data-cv-save-watch]');
  const action = (name) => panel.locator(`[data-cv-watch-action="${name}"]`);
  const state = (name) => panel.locator(`[data-cv-watch-state="${name}"]`);
  const save = provider.locator('[data-qa="profile-layout-save-button"]');
  const snapshot = () => store.get('jobs-cv-snapshots:jobs');
  const baseline = () =>
    provider.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === '/resume_converter/resume.txt' &&
        url.searchParams.get('hash') === 'russian'
      );
    });
  const capture = async (name) => {
    const directory = process.env.CV_HIDDEN_EMPLOYER_SCREENSHOTS;
    if (directory) {
      await mkdir(directory, { recursive: true });
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(directory, `${name}.png`) });
    }
  };
  try {
    await provider.goto(fixture.url);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${fixture.base}/#/cv`);
    const [opened] = await Promise.all([baseline(), action('start').click()]);
    await opened.finished();
    await state('watching').waitFor();
    assert.equal(
      await provider
        .locator('[data-qa="resume-editor-experience-area-input"]')
        .count(),
      0
    );
    const description = 'Owner changed the linked employer description';
    await provider.locator('textarea').fill(description);
    assert.equal(fixture.counts().ownerSaves, 0);
    await save.click();
    if (process.env.CV_HIDDEN_EMPLOYER_BEFORE === '1') {
      await state('not-saved').waitFor();
      await capture('before');
      assert.equal(await snapshot(), null);
      return { ownerSaves: 1, verifiedSaves: 0 };
    }
    await state('saved').waitFor();
    const saved = await snapshot();
    const [owner, other] = saved.snapshots;
    assert.equal(owner.workplace.recordId, '123');
    assert.equal(owner.cv.jobs[0].description, description);
    assert.equal(owner.cv.jobs[0].areaId, '1');
    assert.equal(owner.cv.jobs[0].industries[0].id, '7.540');
    assert.equal(
      other.cv.jobs[0].company,
      'Unrelated employer retained in the other CV'
    );
    await page.reload();
    await state('saved').waitFor();
    await capture('after');

    const [reopened] = await Promise.all([
      baseline(),
      provider.goto(fixture.url),
    ]);
    await reopened.finished();
    await provider
      .locator('textarea')
      .fill('Owner edit during a metadata mismatch');
    fixture.modes.mismatch = true;
    await save.click();
    await state('not-saved').waitFor();
    await capture('mismatch');
    assert.deepEqual(await snapshot(), saved);
    await action('stop').click();
    await state('stopped').waitFor();
    assert.equal(fixture.counts().ownerSaves, 2);
    assert.equal(fixture.counts().recordNavigations, 2);
    assert.deepEqual(fixture.errors, []);
    return { ownerSaves: 2, verifiedSaves: 1, metadataMismatchRefused: true };
  } finally {
    await fixture.close();
  }
};

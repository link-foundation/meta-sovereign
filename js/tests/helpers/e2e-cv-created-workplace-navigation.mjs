import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import {
  cvCreatedWorkplaceBrowserFixture,
  openFixtureWorkplace,
} from '../../../experiments/issue-56/cv-created-workplace-browser-fixture.mjs';

const checkNavigatingWorkplaceSave = async (
  browser,
  { before = false, direct = false, dismissed = false } = {}
) => {
  const fixture = await cvCreatedWorkplaceBrowserFixture(browser, {
    hydrated: true,
    fullNavigation: true,
  });
  const { page, provider, listUrl, url, store, counters, createdCounters } =
    fixture;
  const panel = page.locator('[data-cv-save-watch]');
  const state = (name) => panel.locator(`[data-cv-watch-state="${name}"]`);
  const action = (name) => panel.locator(`[data-cv-watch-action="${name}"]`);
  const openWorkplace = openFixtureWorkplace(provider);
  const verified = !before && !direct;
  const navigations = [];
  provider.on('domcontentloaded', () => navigations.push(provider.url()));
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${fixture.base}/#/cv`);
    await action('start').click();
    await state('watching').waitFor();
    if (dismissed) {
      const add = provider.locator('[data-qa="list-add"]');
      await add.evaluate((node) =>
        node.addEventListener('click', (event) => event.preventDefault(), {
          once: true,
        })
      );
      await add.click();
      assert.equal(provider.url(), listUrl);
      await provider.locator('article').click();
    }
    if (direct) {
      await provider.goto(url, { referer: listUrl });
    } else {
      assert.equal(await openWorkplace(), verified);
    }
    assert.equal(provider.url(), url);
    assert.equal(await provider.evaluate(() => document.referrer), listUrl);
    assert.equal(createdCounters.exports, verified ? 2 : 0);
    await provider.locator('textarea').fill('Owner created this workplace');
    await provider.locator('[data-qa="profile-layout-save-button"]').click();
    await provider.waitForURL(listUrl, { waitUntil: 'domcontentloaded' });
    await state(verified ? 'saved' : 'not-saved').waitFor();
    const saved = await store.get('jobs-cv-snapshots:jobs');
    assert.equal(
      saved?.snapshots[0].workplace.recordId,
      verified ? '987' : undefined
    );
    assert.equal(createdCounters.records, Number(verified));
    const directory = process.env.CV_WORKPLACE_NAVIGATION_SCREENSHOTS;
    if (directory && !direct) {
      await mkdir(directory, { recursive: true });
      await panel.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: join(directory, before ? 'before.png' : 'after.png'),
      });
    }
    await action('stop').click();
    await state('stopped').waitFor();
    assert.equal(counters.attachments, 1);
    assert.equal(counters.detached, 1);
    assert.equal(createdCounters.ownerSaves, 1);
    assert.deepEqual(navigations, [url, listUrl]);
    assert.deepEqual(fixture.errors, []);
    return {
      ownerSaves: 1,
      verifiedSaves: Number(verified),
      newDocuments: 2,
      direct,
      ...(dismissed && { dismissed }),
    };
  } finally {
    await fixture.close();
  }
};

export const verifyCvFullNavigation = (browser) =>
  checkNavigatingWorkplaceSave(browser, {
    before: process.env.CV_WORKPLACE_NAVIGATION_BEFORE === '1',
  });

export const refuseNavigationWithoutNativeAdd = (browser) =>
  checkNavigatingWorkplaceSave(browser, { direct: true });

export const refuseNavigationAfterDismissedAdd = (browser) =>
  checkNavigatingWorkplaceSave(browser, { direct: true, dismissed: true });

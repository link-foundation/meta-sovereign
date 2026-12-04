import assert from 'node:assert/strict';
import {
  DEFAULT_PORTS,
  DISCOVERY_PATH,
} from '../../src/web/discovery-constants.js';
import { watchFixturePages } from './e2e-page-errors.mjs';
import { linkedinExperienceBrowserFixture } from '../../../experiments/issue-56/linkedin-experience-browser-fixture.mjs';
import {
  inspectLinkedinExperience,
  linkedinInspectionConfig,
} from '../../../experiments/issue-56/linkedin-experience-inspect.mjs';
import { verifyLinkedinAcquisition } from '../../../experiments/issue-56/linkedin-acquisition-native.mjs';
import { verifyLinkedinExportDraft } from '../../../experiments/issue-56/linkedin-experience-native.mjs';
import { verifyLinkedinPositionNative } from '../../../experiments/issue-56/linkedin-position-native.mjs';
import { verifyLinkedinPositionJob } from '../../../experiments/issue-56/linkedin-position-job-native.mjs';
import { verifyLinkedinPositionMedia } from '../../../experiments/issue-56/linkedin-position-media-native.mjs';
import { linkedinPositionReviewBrowserFixture } from '../../../experiments/issue-56/linkedin-position-review-browser-fixture.mjs';
import { inspectLinkedinPositionReview } from '../../../experiments/issue-56/linkedin-position-review-inspect.mjs';

// Model unrelated services without probing the runner's default ports.
export const isolateLinkedinFixtureDiscovery = (context, base) =>
  context.route(
    (url) =>
      url.origin !== base &&
      url.hostname === '127.0.0.1' &&
      `${url.pathname}${url.search}` === DISCOVERY_PATH &&
      DEFAULT_PORTS.includes(Number(url.port)),
    (route) =>
      route.fulfill({
        headers: { 'access-control-allow-origin': base },
        json: {},
      })
  );

export const verifyCvLinkedinPositionReview = async (browser) => {
  const fixture = await linkedinPositionReviewBrowserFixture();
  const context = await browser.newContext();
  const errors = [];
  watchFixturePages(context, browser, fixture.base, errors);
  try {
    await isolateLinkedinFixtureDiscovery(context, fixture.base);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const result = await inspectLinkedinPositionReview(page, fixture);
    assert.deepEqual(fixture.counters, {
      opened: 1,
      saved: 0,
      cancelled: 1,
      detached: 1,
    });
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await context.close();
    await fixture.close();
  }
};

export const verifyCvLinkedinExperience = async (browser) => {
  const native = await verifyLinkedinAcquisition(browser);
  const draft = await verifyLinkedinExportDraft(browser);
  const position = await verifyLinkedinPositionNative(browser);
  const positionJob = await verifyLinkedinPositionJob(browser);
  const positionMedia = await verifyLinkedinPositionMedia(browser);
  const positionReview = await verifyCvLinkedinPositionReview(browser);
  const fixture = await linkedinExperienceBrowserFixture();
  const context = await browser.newContext({ acceptDownloads: true });
  const errors = [];
  watchFixturePages(context, browser, fixture.base, errors);
  try {
    await isolateLinkedinFixtureDiscovery(context, fixture.base);
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    return {
      native,
      draft,
      position,
      positionJob,
      positionMedia,
      positionReview,
      ui: await inspectLinkedinExperience(
        page,
        linkedinInspectionConfig({ base: fixture.base }),
        undefined,
        errors
      ),
    };
  } finally {
    await context.close();
    await fixture.close();
  }
};

import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openJobBrowserSlot } from '../../src/jobs/browser-slot-owner.js';
import { HH_RESUMES_URL } from '../../src/jobs/resume-list.js';

export const verifyRetainedResumeDraft = async (browser) => {
  const profileDir = await mkdtemp(join(tmpdir(), 'hh-resume-draft-'));
  const context = await browser.newContext();
  const page = await context.newPage();
  let detaches = 0;
  let closes = 0;
  const open = async () => ({
    page,
    reused: true,
    detach: async () => detaches++,
    close: async () => closes++,
  });
  try {
    await page.route(HH_RESUMES_URL, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<main><h1>My résumés</h1><form><label>Phone <input name="phone" type="tel"></label></form></main>',
      })
    );
    await page.goto(HH_RESUMES_URL);
    const phone = page.getByLabel('Phone');
    await phone.fill('Owner draft');
    await assert.rejects(openJobBrowserSlot(open, { profileDir }), {
      code: 'jobs-browser-in-use',
    });
    assert.equal(detaches, 1);
    assert.equal(closes, 0);
    assert.equal(page.url(), HH_RESUMES_URL);
    assert.equal(await phone.inputValue(), 'Owner draft');
    await phone.evaluate((input) => {
      input.closest('form').hidden = true;
    });
    const session = await openJobBrowserSlot(open, { profileDir });
    await session.close();
    assert.equal(detaches, 1);
    assert.equal(closes, 1);
    return { detachWithDraft: true, resumeReadAfterDismissal: true };
  } finally {
    await context.close();
    await rm(profileDir, { recursive: true, force: true });
  }
};

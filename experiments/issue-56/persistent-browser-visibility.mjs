import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as bc from 'browser-commander';
import { chromium } from 'playwright';
import { openBrowserSession } from '../../js/src/cv/browser.js';

const headless = process.argv.includes('--headless');
const profileDir = await mkdtemp(join(tmpdir(), 'ms-retained-visibility-'));
const open = (requested) =>
  openBrowserSession({
    headless: requested,
    profileDir,
    persistent: true,
    prepare: async () => {},
    importers: {
      'browser-commander': async () => ({
        ...bc,
        connectOrLaunch: (options) =>
          bc.connectOrLaunch({
            ...options,
            executablePath:
              process.env.E2E_EXECUTABLE_PATH || chromium.executablePath(),
            args: [...options.args, '--no-sandbox', '--disable-dev-shm-usage'],
          }),
      }),
    },
  });
let first;
let reopened;
try {
  first = await open(headless);
  await first.page.setContent('<h1>Private retained browser fixture</h1>');
  await first.detach();
  reopened = await open(!headless);
  const cdp = await reopened.page.context().newCDPSession(reopened.page);
  let observed;
  try {
    const { userAgent } = await cdp.send('Browser.getVersion');
    observed = /\bHeadlessChrome\//.test(userAgent);
  } finally {
    await cdp.detach();
  }
  const sameTarget = reopened.persistent.targetId === first.persistent.targetId;
  assert(sameTarget, 'reuse must preserve the same tab');
  assert.equal(observed, headless);
  assert.equal(
    await reopened.page.locator('h1').textContent(),
    'Private retained browser fixture'
  );
  console.log(
    JSON.stringify({
      requestedHeadless: !headless,
      observedHeadless: observed,
      reportedHeadless: reopened.policy.headless,
      policyScope: reopened.policy.scope,
      sameTarget,
      liveProvider: false,
    })
  );
  assert.equal(reopened.policy.headless, observed);
  assert.equal(reopened.policy.scope, 'retained');
  assert.equal(reopened.policy.requestedHeadless, !headless);
} finally {
  try {
    await (reopened ?? first)?.close();
  } finally {
    await first?.detach().catch(() => {});
    await rm(profileDir, { recursive: true, force: true });
  }
}

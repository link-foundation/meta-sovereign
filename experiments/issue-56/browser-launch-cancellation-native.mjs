import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openJobProbeBrowser } from './job-browser-probe.mjs';

assert(process.env.DISPLAY, 'Run this headed fixture with xvfb-run -a.');
const profileDir = await mkdtemp(join(tmpdir(), 'ms-browser-abort-'));
const controller = new AbortController();
const launches = [];
let issued;
let returned;
try {
  await assert.rejects(
    async () => {
      returned = await openJobProbeBrowser(
        {
          platform: 'hh',
          slot: 'fixture',
          headless: false,
          profileDir,
          signal: controller.signal,
        },
        process.env.E2E_EXECUTABLE_PATH ?? '/opt/google/chrome/chrome',
        launches,
        [
          '--disable-breakpad',
          '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
          '--proxy-server=direct://',
        ],
        (browser) => {
          issued = browser;
          controller.abort();
        }
      );
    },
    { name: 'AbortError' }
  );
  assert.equal(launches.length, 1);
  assert.equal(issued.page.isClosed(), true);
  console.log(
    '[browser-launch-cancellation]',
    JSON.stringify({
      launches: 1,
      headless: false,
      callerReceivedWindow: false,
      cancelledWindowClosed: true,
      providerNavigations: 0,
    })
  );
} finally {
  if (returned) {
    await returned.close();
  } else if (issued && !issued.page.isClosed()) {
    await issued.close();
  }
  await rm(profileDir, { recursive: true, force: true });
}

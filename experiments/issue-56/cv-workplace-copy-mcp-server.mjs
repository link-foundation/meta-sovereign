import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { cvWorkplacePrepareBrowserFixture } from './cv-workplace-prepare-browser-fixture.mjs';
import { openCvWatchOriginal } from './cv-watch-transition-owner.mjs';

const transition = process.argv.includes('--transition');
const followupMode = transition || process.argv.includes('--followup');
const addMode = process.argv.includes('--add');
const stale = process.argv.includes('--stale');
const pairedWorkplace = process.argv.includes('--pair');
const singleTarget = process.argv.includes('--single-target');
const automaticQueue = process.argv.includes('--automatic-queue');
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.E2E_EXECUTABLE_PATH,
  handleSIGTERM: false,
  handleSIGINT: false,
});
const fixture = await cvWorkplacePrepareBrowserFixture(browser, {
  fieldsMode: true,
  copyMode: true,
  followupMode,
  addMode,
  singleTarget,
  pairedWorkplace,
  dedicatedEditor: pairedWorkplace || automaticQueue,
  automaticQueue,
});
const { identity } = fixture.data.sources.find(
  (row) => row.identity.language === 'en'
);
const counterpart = pairedWorkplace
  ? fixture.data.sources.find((row) => row.identity.language === 'ru').identity
  : null;
await fixture.open({ screen: 'overview', shared: !addMode && !singleTarget });
const control = createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/native') {
      await fixture.provider.locator('input[name="position"]').waitFor();
      const image = await fixture.provider.screenshot({ fullPage: true });
      res.writeHead(200, { 'content-type': 'image/png' }).end(image);
      return;
    }
    res.setHeader('content-type', 'application/json');
    if ((followupMode || addMode) && req.method === 'POST') {
      if (
        transition &&
        req.url === '/owner-detach' &&
        fixture.counters.saves === 0
      ) {
        const ownerSave = await openCvWatchOriginal(fixture);
        await ownerSave.click();
      } else if (req.url === '/open-original' && fixture.counters.saves === 1) {
        await fixture.open({ context: true });
      } else if (
        req.url === '/owner-save' &&
        fixture.counters.saves < (addMode ? 1 : 2)
      ) {
        if (stale && fixture.counters.saves === 1) {
          fixture.followup.keepOriginalInExport();
        }
        await fixture.provider
          .locator('[data-qa="profile-layout-save-button"]')
          .click();
      } else {
        res.writeHead(409).end('{}');
        return;
      }
      res.end('{}');
      return;
    }
    if (req.method !== 'GET' || req.url !== '/') {
      res.writeHead(404).end('{}');
      return;
    }
    const cvSnapshots =
      followupMode || addMode
        ? ((await fixture.store.get('jobs-cv-snapshots:jobs'))?.snapshots ?? [])
        : [];
    const latest = transition
      ? await fixture.store.get('jobs-cv-watch-latest:jobs')
      : null;
    const watch = latest
      ? await fixture.store.get(`jobs-cv-watch:${latest.requestId}`)
      : null;
    res.end(
      JSON.stringify({
        source: `${identity.exportId}:${identity.hash}`,
        ...(counterpart && {
          counterpartSource: `${counterpart.exportId}:${counterpart.hash}`,
        }),
        ...fixture.counters,
        errors: fixture.errors,
        ...((followupMode || addMode) && {
          snapshots: cvSnapshots.map(({ hash, attemptId, workplace, cv }) => ({
            hash,
            attemptId,
            workplace,
            jobs: cv.jobs.length,
          })),
        }),
        ...(transition && {
          watch: watch && {
            code: watch.code,
            state: watch.state,
            saves: watch.saves,
          },
        }),
        authenticatedProvider: false,
      })
    );
  } catch (error) {
    console.error(error.message);
    res.writeHead(500).end('{}');
  }
});
await new Promise((resolve) => control.listen(0, '127.0.0.1', resolve));
console.log(
  JSON.stringify({
    pid: process.pid,
    base: fixture.base,
    control: `http://127.0.0.1:${control.address().port}`,
    source: `${identity.exportId}:${identity.hash}`,
  })
);
let closing;
const close = () =>
  (closing ??= (async () => {
    await new Promise((resolve) => control.close(resolve));
    await fixture.close();
    await browser.close();
  })());
process.once('SIGTERM', close);
process.once('SIGINT', close);

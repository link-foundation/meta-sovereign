import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { makeBrowserCommander } from 'browser-commander';
import { createMemoryStore } from '../../src/storage/universal.js';
import { openJobBrowserSlot } from '../../src/jobs/browser-slot-owner.js';
import { withHhAliasExport } from '../../src/jobs/cv-experience-browser.js';
import { resumeExportProvider } from '../../../experiments/issue-56/resume-export-provider.mjs';
import { resumeListHtml } from '../../../experiments/issue-56/resume-list-fixture.mjs';

const account =
  '<header data-qa="mainmenu_applicantProfilePage">Fixture account</header>';

const routeResumeExport = async (route, provider) => {
  if (await provider.route(route)) {
    return;
  }
  const url = route.request().url();
  if (url === 'https://hh.ru/applicant/resumes') {
    await route.fulfill({
      contentType: 'text/html',
      body: `${account}${resumeListHtml()}`,
    });
    return;
  }
  if (
    ['english', 'russian-old'].some(
      (hash) => url === `https://hh.ru/resume/${hash}`
    )
  ) {
    await route.fulfill({
      contentType: 'text/html',
      body: `${account}<h1>Owned CV fixture</h1>`,
    });
    return;
  }
  await route.abort('blockedbyclient');
};

const verifyDraftOutcome = async ({
  page,
  store,
  provider,
  outcome,
  draftAt,
  draftUrl,
  detached,
  closed,
  sourceUnchanged,
}) => {
  const expected =
    draftAt === 'first' ? [{ hash: 'english', format: 'html' }] : [];
  const observed = {
    outcome,
    url: page.url(),
    draft: (await page.getByLabel('Phone').count())
      ? await page.getByLabel('Phone').inputValue()
      : null,
    downloads: provider.downloads,
    published: (
      await store.query((row) => row.id?.startsWith('jobs-resume-artifact:'))
    ).map(({ hash }) => hash),
    detaches: detached,
    closes: closed,
    sourceUnchanged,
  };
  assert.deepEqual(observed, {
    outcome: { state: 'failed', code: 'jobs-cv-draft' },
    url: draftUrl,
    draft: 'Edited by the owner',
    downloads: expected,
    published: expected.map(({ hash }) => hash),
    detaches: 1,
    closes: 0,
    sourceUnchanged: true,
  });
  return {
    stage: draftAt,
    verifiedDownloads: expected.length,
    detaches: detached,
  };
};

const readPair = async (browser, { draftAt, capture, retained } = {}) => {
  const provider = await resumeExportProvider();
  const source = await browser.newContext();
  const isolated = await browser.newContext();
  try {
    const application = await source.newPage();
    await application.setContent('<button>Respond to vacancy</button>');
    const page = await isolated.newPage();
    const applicationHtml = await application.content();
    await provider.prepare(isolated);
    await isolated.route('**/*', (route) => routeResumeExport(route, provider));
    let detached = 0;
    let closed = 0;
    const openBrowser = async () => {
      const commander = makeBrowserCommander({
        page,
        enableNetworkTracking: false,
        enableNavigationManager: false,
        enableDialogManager: false,
      });
      return {
        page,
        commander,
        reused: Boolean(retained),
        close: async () => {
          closed++;
          await commander.destroy();
        },
        detach: async () => {
          detached++;
          await commander.destroy();
        },
      };
    };
    if (retained) {
      await page.goto('https://hh.ru/applicant/resumes');
    }
    const store = createMemoryStore();
    const read = provider.service({
      store,
      storeDir: provider.artifactRoot,
      openSession: retained
        ? (options) =>
            openJobBrowserSlot(openBrowser, {
              ...options,
              profileDir: join(provider.artifactRoot, 'jobs-profile'),
              persistent: true,
            })
        : () => assert.fail('The Jobs browser must stay untouched.'),
      openAliasExport: (options) =>
        withHhAliasExport({
          ...options,
          open: async ({ slot, profileDir }) => {
            assert.equal(slot, 'cv-aliases');
            assert.match(
              profileDir,
              /browser-profiles\/cv-aliases\/cv-aliases$/u
            );
            return openBrowser();
          },
          attach: async () => {
            throw new Error('The dedicated fixture is already signed in.');
          },
        }),
    }).readResumeExports;
    const progress = [];
    let draftUrl;
    const task = read(
      {
        resumes: ['english', 'russian-old'],
        formats: ['html'],
        browserSlot: 'jobs',
        dedicated: !retained,
        signal: new AbortController().signal,
      },
      async (change) => {
        progress.push(change);
        const ready = draftAt === 'list' && change.total === 2;
        const exported =
          draftAt === 'first' && change.result?.hash === 'english';
        if (ready || exported) {
          draftUrl = page.url();
          await page.evaluate(() => {
            globalThis.document.body.insertAdjacentHTML(
              'beforeend',
              '<main><form><label>Phone <input name="phone" type="tel"></label></form></main>'
            );
          });
          await page.getByLabel('Phone').fill('Edited by the owner');
        }
      }
    );
    if (draftAt) {
      const outcome = await task.then(
        ({ results }) => ({ state: 'completed', count: results.length }),
        (error) => ({ state: 'failed', code: error.code })
      );
      await capture?.(page, draftAt);
      return await verifyDraftOutcome({
        page,
        store,
        provider,
        outcome,
        draftAt,
        draftUrl,
        detached,
        closed,
        sourceUnchanged: (await application.content()) === applicationHtml,
      });
    }
    const result = await task;
    assert.deepEqual(provider.downloads, [
      { hash: 'english', format: 'html' },
      { hash: 'russian-old', format: 'html' },
    ]);
    assert.deepEqual(
      result.results.map(({ language, browserSlot }) => [
        language,
        browserSlot,
      ]),
      [
        ['en', 'jobs'],
        ['ru', 'jobs'],
      ]
    );
    assert.equal(progress[0].total, 2);
    assert.equal(detached, retained ? 0 : 1);
    assert.equal(closed, retained ? 1 : 0);
    assert.equal(await application.content(), applicationHtml);
    return {
      downloads: 2,
      detaches: detached,
      closes: closed,
      originalPageChanged: false,
    };
  } finally {
    await Promise.all([source.close(), isolated.close(), provider.close()]);
  }
};

export const verifyDedicatedResumePair = (browser, { retained } = {}) =>
  readPair(browser, { retained });

export const verifyDedicatedResumeDraft = async (
  browser,
  { only, screenshots, retained } = {}
) => {
  const capture =
    screenshots &&
    (async (page, stage) => {
      await mkdir(screenshots, { recursive: true });
      await page.screenshot({ path: join(screenshots, `${stage}.png`) });
    });
  const results = [];
  for (const draftAt of only ? [only] : ['list', 'first']) {
    results.push(await readPair(browser, { draftAt, capture, retained }));
  }
  return results;
};

export const verifyRetainedResumeExportDraft = (browser) =>
  verifyDedicatedResumeDraft(browser, { retained: true });

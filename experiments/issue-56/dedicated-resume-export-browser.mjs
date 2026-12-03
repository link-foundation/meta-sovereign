import assert from 'node:assert/strict';
import { makeBrowserCommander } from 'browser-commander';
import { createMemoryStore } from '../../js/src/storage/universal.js';
import { withHhAliasExport } from '../../js/src/jobs/cv-experience-browser.js';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { resumeExportProvider } from './resume-export-provider.mjs';
import { resumeListHtml } from './resume-list-fixture.mjs';

await runBrowserScenarios('dedicated-resume-export', [
  async function readExactPair(browser) {
    const provider = await resumeExportProvider();
    const source = await browser.newContext();
    const isolated = await browser.newContext();
    try {
      const application = await source.newPage();
      await application.setContent('<button>Respond to vacancy</button>');
      const page = await isolated.newPage();
      const applicationHtml = await application.content();
      await provider.prepare(isolated);
      await isolated.route('**/*', async (route) => {
        if (await provider.route(route)) {
          return;
        }
        if (route.request().url() === 'https://hh.ru/applicant/resumes') {
          await route.fulfill({
            contentType: 'text/html',
            body: `<header data-qa="mainmenu_applicantProfilePage">Fixture account</header>${resumeListHtml()}`,
          });
          return;
        }
        if (
          ['english', 'russian-old'].some(
            (hash) => route.request().url() === `https://hh.ru/resume/${hash}`
          )
        ) {
          await route.fulfill({
            contentType: 'text/html',
            body: '<h1>Owned CV fixture</h1>',
          });
          return;
        }
        await route.abort('blockedbyclient');
      });
      let detached = 0;
      const read = provider.service({
        store: createMemoryStore(),
        storeDir: provider.artifactRoot,
        openSession: () => assert.fail('The Jobs browser must stay untouched.'),
        openAliasExport: (options) =>
          withHhAliasExport({
            ...options,
            open: async ({ slot, profileDir }) => {
              assert.equal(slot, 'cv-aliases');
              assert.match(
                profileDir,
                /browser-profiles\/cv-aliases\/cv-aliases$/u
              );
              const commander = makeBrowserCommander({
                page,
                enableNetworkTracking: false,
                enableNavigationManager: false,
                enableDialogManager: false,
              });
              return {
                page,
                commander,
                detach: async () => {
                  detached++;
                  await commander.destroy();
                },
              };
            },
            attach: async () => {
              throw new Error('The dedicated fixture is already signed in.');
            },
          }),
      }).readResumeExports;
      const progress = [];
      const result = await read(
        {
          resumes: ['english', 'russian-old'],
          formats: ['html'],
          browserSlot: 'jobs',
          dedicated: true,
          signal: new AbortController().signal,
        },
        (change) => progress.push(change)
      );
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
      assert.equal(detached, 1);
      assert.equal(await application.content(), applicationHtml);
      return {
        dedicatedDownloads: 2,
        detaches: detached,
        originalPageChanged: false,
      };
    } finally {
      await Promise.all([source.close(), isolated.close(), provider.close()]);
    }
  },
]);

import React from 'react';
import { renderToString } from 'react-dom/server';
import { build } from 'esbuild';
import { makeBrowserCommander } from 'browser-commander';
import { NativeCvWorkplace } from './cv-prepare-workplace-native.mjs';
import { NativeCvWorkplaceList } from './cv-workplace-list-native.mjs';
import { cvPrepareFixture } from './cv-prepare-fixture.mjs';
import { vacancyBrowserFixture } from './vacancy-browser-fixture.mjs';
import {
  observeNativeCvWorkplace,
  prepareNativeCvWorkplace,
} from '../../js/src/jobs/cv-prepare-workplace.js';
import { observeCvPreparationSave } from '../../js/src/jobs/cv-prepare-observation.js';
import { cvWorkplaceDictionaryRows } from './cv-workplace-fields-fixture.mjs';
import { cvWorkplaceFollowupState } from './cv-workplace-followup-state.mjs';
import { bilingualTechnologyCv } from './cv-technology-fixture.mjs';
import { withHhExperienceBrowser } from '../../js/src/jobs/cv-experience-browser.js';
import { verifyOwnerCvSave } from '../../js/src/jobs/cv-save-cycle.js';

let bundle;
const attachProvider = (provider, counters) => async () => {
  counters.attached++;
  const commander = makeBrowserCommander({
    page: provider,
    enableNetworkTracking: false,
    enableNavigationManager: false,
    enableDialogManager: false,
  });
  return {
    page: provider,
    commander,
    detach: async () => {
      counters.detached++;
      await commander.destroy();
    },
  };
};

export const cvWorkplacePrepareBrowserFixture = async (
  browser,
  {
    fieldsMode = false,
    copyMode = false,
    followupMode = false,
    addMode = false,
    singleTarget = false,
    experienceMode = false,
    pairedWorkplace = false,
    dedicatedEditor = false,
    automaticQueue = false,
  } = {}
) => {
  const changeId = 'en:jobs.0.description';
  const data = await cvPrepareFixture({
    selected: [changeId],
    emptyWorkplaces: addMode ? 'en' : undefined,
  });
  const change = data.review?.report.changes.find((row) => row.id === changeId);
  const source = data.sources.find((row) => row.cv.language === 'en');
  const { hash } = source.identity;
  const [originalJob] = addMode
    ? bilingualTechnologyCv('en').jobs
    : source.cv.jobs;
  const russian = data.sources.find((row) => row.cv.language === 'ru');
  const otherHash = russian.identity.hash;
  const followup =
    followupMode || addMode
      ? cvWorkplaceFollowupState({
          hash,
          otherHash,
          job: originalJob,
          emptyTarget: addMode,
          singleTarget,
          ...(pairedWorkplace && { russianJob: russian.cv.jobs[0] }),
        })
      : null;
  bundle ??= build({
    stdin: {
      contents:
        "import React from 'react';import{hydrateRoot}from'react-dom/client';import{NativeCvWorkplace}from'./experiments/issue-56/cv-prepare-workplace-native.mjs';import{NativeCvWorkplaceList}from'./experiments/issue-56/cv-workplace-list-native.mjs';setTimeout(()=>{hydrateRoot(document.getElementById('root'),React.createElement(globalThis.fixtureProps.screen?NativeCvWorkplaceList:NativeCvWorkplace,globalThis.fixtureProps));globalThis.fixtureHydrated=true;},globalThis.fixtureDelay);",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }).then((result) => result.outputFiles[0].text);
  const script = await bundle;
  const native = await browser.newContext();
  const provider = await native.newPage();
  const jobs = experienceMode ? await browser.newContext() : null;
  const cookieSource = await jobs?.newPage();
  const sourceUrl = 'https://hh.ru/applicant/resumes';
  let options = {};
  let beforeRead;
  let app;
  const counters = {
    attached: 0,
    detached: 0,
    reads: 0,
    navigations: 0,
    saves: 0,
    destinations: [],
  };
  const props = (saved = false) => ({
    job: { ...originalJob, ...(saved ? options.saved : options.live) },
    hash,
    otherHash,
    shared: options.shared ?? false,
    maxLength: options.maxLength ?? 24000,
    fieldsMode,
    membershipMode: options.membershipMode ?? followupMode,
    captureSave: Boolean(followup),
    discardConfirmation: experienceMode,
  });
  const html = (saved, screen, record, url, recordId) => {
    const russianContext =
      pairedWorkplace &&
      (url.searchParams.get('resumeFrom') === otherHash ||
        url.pathname === `/resume/${otherHash}` ||
        recordId === '456');
    const value = {
      ...props(saved),
      ...record,
      ...(russianContext && {
        hash: otherHash,
        otherHash: hash,
        russianTarget: true,
        ...(record && { target: record.shared, shared: record.target }),
      }),
      ...(saved &&
        record &&
        options.saved && {
          job: { ...record.job, ...options.saved },
        }),
      ...(screen
        ? {
            screen,
            list: {
              allowAdd: copyMode || addMode,
              workplaces:
                screen === 'list' ? followup?.workplaces() : undefined,
              ...options.list,
            },
          }
        : {}),
    };
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>body{font:17px system-ui;margin:24px;max-width:850px}textarea{display:block;width:95%;height:300px;margin:16px 0}input,button{margin:6px;padding:10px}label{display:block}</style></head><body>${experienceMode ? '<nav data-qa="mainmenu_applicantProfilePage">Fixture profile</nav>' : ''}<div id="root">${renderToString(React.createElement(screen ? NativeCvWorkplaceList : NativeCvWorkplace, value))}</div><script>globalThis.fixtureProps=${JSON.stringify(value).replaceAll('<', '\\u003c')};globalThis.fixtureDelay=${options.delay ?? 100};globalThis.fixtureInputs=0;globalThis.fixtureSaves=0;globalThis.fixturePickerSaves=0;globalThis.fixtureCancels=0;</script><script src="/fixture.js"></script></body></html>`;
  };
  await native.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://hh.ru') {
      return route.abort('blockedbyclient');
    }
    if (url.pathname === '/fixture.js') {
      return route.fulfill({
        contentType: 'application/javascript',
        body: script,
      });
    }
    if (url.pathname === '/fixture/save') {
      counters.saves++;
      followup?.save(route.request().postData());
      return route.fulfill({ body: 'saved fixture' });
    }
    const recordId = url.pathname.match(
      /^\/profile\/edit\/experience\/(\d+)$/u
    )?.[1];
    const record = followup?.record(recordId);
    if (route.request().isNavigationRequest()) {
      counters.navigations++;
      counters.destinations.push(url.href);
      const screen =
        url.pathname === '/profile/edit/experience'
          ? 'list'
          : url.pathname.startsWith('/resume/')
            ? 'overview'
            : undefined;
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: html(false, screen, record, url, recordId),
      });
    }
    counters.reads++;
    if (beforeRead) {
      const work = beforeRead;
      beforeRead = null;
      await work();
    }
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: options.challenge
        ? '<input name="captcha">'
        : followup && url.pathname === '/profile/edit/experience'
          ? followup.list()
          : followup && url.pathname === '/resume_converter/resume.txt'
            ? followup.export(url.searchParams.get('hash'))
            : html(true, undefined, record, url, recordId),
    });
  });
  const open = async (next = {}) => {
    options = next;
    await provider.goto(
      next.screen === 'overview'
        ? `https://hh.ru/resume/${hash}`
        : next.screen === 'list'
          ? `https://hh.ru/profile/edit/experience?resumeFrom=${hash}&hhtmFrom=resume`
          : `https://hh.ru/profile/edit/experience/${next.recordId ?? '123'}${next.context ? `?resumeFrom=${hash}&hhtmFrom=resume` : ''}`
    );
    await provider.evaluate(() => {
      globalThis.sessionStorage.fixtureListClicks = '0';
    });
  };
  try {
    if (jobs) {
      await jobs.route(sourceUrl, (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<nav data-qa="mainmenu_applicantProfilePage">Fixture Jobs profile</nav>',
        })
      );
      await jobs.addCookies([
        {
          name: 'fixture-hh-session',
          value: 'synthetic',
          url: 'https://hh.ru/',
        },
        {
          name: 'fixture-other-session',
          value: 'synthetic',
          url: 'https://example.test/',
        },
      ]);
      await cookieSource.goto(sourceUrl);
    } else {
      await open();
    }
    const attach = attachProvider(provider, counters);
    const prepare = (input) =>
      input.observeExisting
        ? observeNativeCvWorkplace(input)
        : prepareNativeCvWorkplace({
            ...input,
            readinessMs: 2000,
            settleMs: 50,
          });
    app = await vacancyBrowserFixture(browser, {
      ...(experienceMode && {
        cv: {
          experience: {
            hhWorkplace: {
              storeDir: data.artifactRoot,
              browser: (input) =>
                withHhExperienceBrowser({
                  ...input,
                  open: (options) => {
                    counters.experienceSlot = options.slot;
                    counters.experienceProfile = options.profileDir;
                    return attach();
                  },
                  attach: async ({ profileDir }) => {
                    counters.sourceProfile = profileDir;
                    return {
                      page: cookieSource,
                      detach: async () => {
                        counters.sourceDetached =
                          (counters.sourceDetached ?? 0) + 1;
                      },
                    };
                  },
                }),
              prepare,
              verify: (input) =>
                verifyOwnerCvSave({
                  ...input,
                  pollMs: 100,
                  verificationMs: 2500,
                }),
            },
          },
        },
      }),
      exports: {
        service: () => ({
          artifactRoot: data.artifactRoot,
          ...(automaticQueue && {
            cvAliasAudit: {
              browserSlot: 'jobs',
              everyMs: 250,
              prepareWorkplaces: true,
            },
          }),
          ...(followup && {
            cvWatch: {
              attach,
              verification: { pollMs: 50, verificationMs: 2500 },
            },
          }),
          cvPrepare: {
            attach,
            ...(dedicatedEditor && {
              openEditor: async ({ run, signal }) => {
                signal.throwIfAborted();
                const session = await attach();
                counters.dedicatedOpened = (counters.dedicatedOpened ?? 0) + 1;
                try {
                  return await run(session);
                } finally {
                  await session.detach();
                }
              },
            }),
            prepare,
            observeSave: (input) =>
              observeCvPreparationSave({
                ...input,
                durationMs: 15000,
                verify: (attempt) =>
                  verifyOwnerCvSave({
                    ...attempt,
                    pollMs: 75,
                    verificationMs: 2500,
                  }),
              }),
          },
        }),
      },
    });
    for (const row of [...data.rows, ...cvWorkplaceDictionaryRows()]) {
      await app.store.put(row);
    }
    return {
      ...app,
      data,
      provider,
      cookieSource,
      change,
      counters,
      followup,
      open,
      beforeRead: (work) => {
        beforeRead = work;
      },
      close: async () => {
        await app.close();
        await native.close();
        await jobs?.close();
        await data.close();
      },
    };
  } catch (error) {
    await app?.close();
    await native.close();
    await jobs?.close();
    await data.close();
    throw error;
  }
};

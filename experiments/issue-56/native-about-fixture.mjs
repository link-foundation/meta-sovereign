import React from 'react';
import { renderToString } from 'react-dom/server';
import { build } from 'esbuild';
import { makeBrowserCommander } from 'browser-commander';
import { NativeCvAbout } from './cv-prepare-native.mjs';
import { cvWatchSavedHtml } from './cv-watch-browser-fixture.mjs';
import { verifyOwnerCvSave } from '../../js/src/jobs/cv-save-cycle.js';
import { observeCvPreparationSave } from '../../js/src/jobs/cv-prepare-observation.js';

let bundle;

export const nativeAboutFixture = async (
  browser,
  { hash, before, managed = false }
) => {
  bundle ??= build({
    stdin: {
      contents:
        "import React from 'react';import{hydrateRoot}from'react-dom/client';import{NativeCvAbout}from'./experiments/issue-56/cv-prepare-native.mjs';setTimeout(()=>{hydrateRoot(document.getElementById('root'),React.createElement(NativeCvAbout,globalThis.fixtureProps));globalThis.fixtureHydrated=true;},globalThis.fixtureDelay);",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }).then((result) => result.outputFiles[0].text);
  const script = await bundle;
  const native = await browser.newContext();
  try {
    const provider = await native.newPage();
    let options = {};
    let exportReads = 0;
    const counters = { attached: 0, detached: 0, navigations: 0 };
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
      if (url.pathname === '/resume_converter/resume.txt') {
        exportReads++;
        const about = await provider.evaluate(
          () => globalThis.fixtureSavedAbout
        );
        return route.fulfill({
          contentType: 'text/html; charset=utf-8',
          body: cvWatchSavedHtml(about ?? options.about ?? before),
        });
      }
      counters.navigations++;
      const props = {
        about: options.about ?? before,
        initialOpen: options.initialOpen ?? false,
        maxLength: options.maxLength ?? 24000,
        stealFocus: options.stealFocus ?? false,
      };
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        body: `<!doctype html><html lang="en"><head><style>body{font:18px system-ui;margin:32px;max-width:850px}textarea{display:block;width:95%;min-height:440px;margin:16px 0}button{margin:8px;padding:12px}</style></head><body>${managed ? '<div data-qa="mainmenu_applicantProfilePage">Fixture account</div>' : ''}<div id="root">${renderToString(React.createElement(NativeCvAbout, props))}</div><script>globalThis.fixtureProps=${JSON.stringify(props).replaceAll('<', '\\u003c')};globalThis.fixtureDelay=${options.delay ?? 100};globalThis.fixtureInputs=0;globalThis.fixtureSaves=0;globalThis.fixtureOpeners=0;globalThis.fixtureCancels=0;</script><script src="/fixture.js"></script></body></html>`,
      });
    });
    const open = async (next = {}) => {
      options = next;
      await provider.goto(`https://hh.ru/resume/${next.hash ?? hash}`);
    };
    if (!managed) {
      await open();
    }
    const attach = async () => {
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
    return {
      provider,
      counters,
      open,
      attach,
      cvPrepare: {
        attach,
        observeSave: (input) =>
          observeCvPreparationSave({
            ...input,
            durationMs: 20000,
            verify: (attempt) =>
              verifyOwnerCvSave({
                ...attempt,
                pollMs: 50,
                verificationMs: 2000,
              }),
          }),
      },
      exportReads: () => exportReads,
      close: () => native.close(),
    };
  } catch (error) {
    await native.close();
    throw error;
  }
};

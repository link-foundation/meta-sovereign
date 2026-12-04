import { createInterface } from 'node:readline';
import { cvPrepareBrowserFixture } from './cv-prepare-browser-fixture.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvPreparationExisting } from '../../js/tests/helpers/e2e-cv-prepare-existing.mjs';

const interactive = async (browser) => {
  const fixture = await cvPrepareBrowserFixture(browser, {
    managedEditor: true,
  });
  const { provider } = fixture;
  const field = provider.locator('textarea');
  const ownerText = 'Owner draft with a different biography.';
  let commands;
  try {
    await fixture.open({ initialOpen: true });
    await provider.waitForFunction(() => globalThis.fixtureHydrated);
    await field.fill(ownerText);
    console.log(JSON.stringify({ url: `${fixture.base}/#/cv` }));
    const navigationCount = fixture.counters.navigations;
    commands = createInterface({ input: process.stdin, terminal: false });
    for await (const input of commands) {
      if (input === 'close') {
        return;
      }
      if (input === 'save') {
        await provider.locator('[data-qa="resume-partial-edit-save"]').click();
      }
      if (input === 'save' || input === 'stats') {
        console.log(
          JSON.stringify({
            native: await provider.evaluate(() => ({
              saves: globalThis.fixtureSaves,
              opens: globalThis.fixtureOpeners,
              inputs: globalThis.fixtureInputs,
              cancels: globalThis.fixtureCancels,
              text:
                document.querySelector('textarea')?.value ??
                globalThis.fixtureSavedAbout,
              editorFocused: document.activeElement.matches('textarea'),
            })),
            extraNavigations: fixture.counters.navigations - navigationCount,
            exportReads: fixture.exportReads(),
            errors: fixture.errors,
          })
        );
      }
    }
  } finally {
    commands?.close();
    process.stdin.pause();
    await fixture.close();
  }
};

const [screenshots, mode] = process.argv.slice(2);
await runBrowserScenarios('cv-existing-about', [
  mode === '--interactive'
    ? interactive
    : (browser) =>
        verifyCvPreparationExisting(browser, {
          screenshots,
          before: mode === '--before',
        }),
]);

import { createInterface } from 'node:readline';
import { cvWorkplacePrepareBrowserFixture } from './cv-workplace-prepare-browser-fixture.mjs';
import { runBrowserScenarios } from '../../js/tests/helpers/e2e-browser-scenarios.mjs';
import { verifyCvObserveWorkplace } from '../../js/tests/helpers/e2e-cv-observe-workplace.mjs';

const interactive = async (browser) => {
  const fixture = await cvWorkplacePrepareBrowserFixture(browser, {
    followupMode: true,
    singleTarget: true,
  });
  const { provider, counters } = fixture;
  let commands;
  try {
    await fixture.open();
    await provider.waitForFunction(() => globalThis.fixtureHydrated);
    await provider
      .locator('textarea')
      .fill('Owner workplace draft for an independent browser check.');
    const navigationCount = counters.navigations;
    console.log(JSON.stringify({ url: `${fixture.base}/#/cv` }));
    commands = createInterface({ input: process.stdin, terminal: false });
    for await (const input of commands) {
      if (input === 'close') {
        return;
      }
      if (input === 'save') {
        await provider
          .locator('[data-qa="profile-layout-save-button"]')
          .click();
      }
      if (input === 'stats') {
        console.log(
          JSON.stringify({
            saves: counters.saves,
            reads: counters.reads,
            nativeNavigations: counters.destinations.slice(navigationCount),
            form: await provider.evaluate(() => ({
              text: document.querySelector('textarea')?.value,
              inputs: globalThis.fixtureInputs,
              focused: document.activeElement.matches('textarea'),
            })),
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
await runBrowserScenarios('cv-observe-workplace', [
  mode === '--interactive'
    ? interactive
    : (browser) =>
        verifyCvObserveWorkplace(browser, {
          screenshots,
          before: mode === '--before',
        }),
]);

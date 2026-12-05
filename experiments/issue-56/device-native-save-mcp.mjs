import { openLibrary, seed } from './device-transfer-export-mcp.mjs';

const mockNativeSave = () => {
  const calls = [];
  globalThis.deviceExportCalls = calls;
  globalThis.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'ios',
    isPluginAvailable: (name) => name === 'MetaSovereignDeviceFiles',
    Plugins: {
      MetaSovereignDeviceFiles: {
        begin: ({ name, size }) => {
          calls.push({ begin: { name, size } });
          return Promise.resolve({ id: String(calls.length) });
        },
        append: ({ id, data }) => {
          calls.push({ append: { id, data: globalThis.atob(data) } });
          return Promise.resolve();
        },
        save: ({ id }) =>
          new Promise((resolve) => {
            calls.push({ save: id });
            globalThis.dismissFixtureDocumentPicker = resolve;
          }),
        discard: ({ id }) => {
          calls.push({ discard: id });
          return Promise.resolve();
        },
      },
    },
  };
};

export default async (page, { origin, beforeBundle, screenshots }) => {
  const source = await openLibrary(page.context().browser(), origin, {
    beforeBundle,
    setup: mockNativeSave,
  });
  const { tab, library } = source;
  const downloads = [];
  tab.on('download', (event) => downloads.push(event.suggestedFilename()));
  try {
    await seed(source.input);
    await library.getByText('3 attachments saved on this device.').waitFor();
    const button = library.getByRole('button', {
      name: 'Download · notes.txt',
    });
    if (beforeBundle) {
      const next = tab.waitForEvent('download');
      await button.click();
      await next;
      await library.screenshot({ path: `${screenshots}/before.png` });
      return {
        webDownload: downloads,
        bridgeCalls: await tab.evaluate(() => globalThis.deviceExportCalls),
      };
    }
    await button.click();
    await tab.waitForFunction(() => globalThis.deviceExportCalls.length === 3);
    const calls = await tab.evaluate(() => globalThis.deviceExportCalls);
    if (
      calls[0].begin.name !== 'notes.txt' ||
      calls[1].append.data !== 'notes.txt' ||
      calls[2].save !== '1' ||
      (await button.isEnabled())
    ) {
      throw new Error('Native document save did not receive the offline file');
    }
    await library.screenshot({ path: `${screenshots}/waiting.png` });
    await tab.evaluate(() =>
      globalThis.dismissFixtureDocumentPicker({ saved: false })
    );
    await tab.waitForFunction(
      () => globalThis.deviceExportCalls.at(-1)?.discard === '1'
    );
    await button.click({ trial: true });
    await library.screenshot({ path: `${screenshots}/cancelled.png` });

    await library.getByRole('checkbox', { name: /notes\.txt/ }).check();
    await library.getByRole('checkbox', { name: /summary\.txt/ }).check();
    await library
      .getByRole('button', { name: 'Export selected files' })
      .click();
    await tab.waitForFunction(() => globalThis.deviceExportCalls.length === 7);
    const group = await tab.evaluate(() =>
      globalThis.deviceExportCalls.slice(4)
    );
    if (
      group[0].begin.name !== 'meta-sovereign.ms-attachments' ||
      !group[1].append.data.startsWith('MS-ATTACHMENTS/1\n') ||
      !group[1].append.data.includes('notes.txt') ||
      !group[1].append.data.includes('summary.txt') ||
      group[1].append.data.includes('keep-local.txt') ||
      downloads.length
    ) {
      throw new Error(
        'Native document save did not receive exactly the selected transfers'
      );
    }
    await tab.evaluate(() =>
      globalThis.dismissFixtureDocumentPicker({ saved: true })
    );
    await button.click({ trial: true });
    return {
      calls: await tab.evaluate(() => globalThis.deviceExportCalls),
      webDownload: downloads,
    };
  } finally {
    await source.context.close();
  }
};

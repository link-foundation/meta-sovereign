export const openLibrary = async (browser, origin, options = {}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    serviceWorkers: 'block',
  });
  await context.addInitScript(() => {
    const storage = globalThis.localStorage;
    storage.setItem('metaSovereignLocale', 'en');
    storage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
    storage.setItem('metaSovereignBrowserPeerSyncDisabled', 'true');
  });
  if (options.setup) {
    await context.addInitScript(options.setup);
  }
  const { beforeCss, beforeBundle } = options;
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || url.pathname.startsWith('/api/')) {
      return route.abort();
    }
    if (beforeBundle && url.pathname.endsWith('/app.min.js')) {
      return route.fulfill({
        path: beforeBundle,
        contentType: 'text/javascript',
      });
    }
    if (beforeCss && url.pathname.endsWith('/app.css')) {
      return route.fulfill({ path: beforeCss, contentType: 'text/css' });
    }
    return route.continue();
  });
  const tab = await context.newPage();
  tab.setDefaultTimeout(12000);
  await tab.goto(`${origin}/#/settings`);
  await tab.locator('[data-action="device-files-open"]').click();
  const library = tab.locator('[data-archive-device-library]');
  await library.getByText('No saved files on this page.').waitFor();
  return {
    context,
    tab,
    library,
    input: library.locator('input[type="file"]'),
  };
};

export const seed = (input) =>
  input.evaluate(async (element) => {
    const files = new globalThis.DataTransfer();
    for (const name of ['notes.txt', 'summary.txt', 'keep-local.txt']) {
      const bytes = new TextEncoder().encode(name);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      const sha = Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, '0')
      ).join('');
      const item = {
        size: bytes.length,
        name,
        path: `/api/media/whatsapp/${sha}.txt`,
      };
      files.items.add(
        new globalThis.File(
          [`MS-ATTACHMENT/1\n${JSON.stringify(item)}\n`, bytes],
          `${name}.ms-attachment`
        )
      );
    }
    element.files = files.files;
    element.dispatchEvent(new globalThis.Event('change', { bubbles: true }));
  });

export default async (page, { origin, screenshots, beforeCss, bundle }) => {
  const browser = page.context().browser();
  const source = await openLibrary(browser, origin, { beforeCss });
  try {
    await seed(source.input);
    await source.library
      .getByText('3 attachments saved on this device.')
      .waitFor();
    const exportButton = source.library.getByRole('button', {
      name: 'Export selected files',
    });
    if (beforeCss) {
      if (await exportButton.count()) {
        throw new Error(
          'The previous build unexpectedly supports selected export'
        );
      }
      await source.library.screenshot({ path: `${screenshots}/before.png` });
      return { before: true, saved: 3 };
    }
    if (await exportButton.isEnabled()) {
      throw new Error('Export starts enabled without a selected file');
    }
    await source.library
      .getByRole('button', { name: 'Select this page' })
      .click();
    await source.library
      .getByRole('checkbox', { name: /keep-local\.txt/ })
      .uncheck();
    await source.library.screenshot({ path: `${screenshots}/selected.png` });
    const downloads = [];
    source.tab.on('download', (event) =>
      downloads.push(event.suggestedFilename())
    );
    const nextDownload = source.tab.waitForEvent('download');
    await exportButton.click();
    await (await nextDownload).saveAs(bundle);
    const target = await openLibrary(browser, origin);
    try {
      await target.input.setInputFiles(bundle);
      await target.library
        .getByText('2 attachments saved on this device.')
        .waitFor();
      const restored = await target.library
        .getByRole('button', { name: /^Download ·/ })
        .evaluateAll((buttons) =>
          buttons.map((button) => button.getAttribute('aria-label'))
        );
      if (
        downloads.join(',') !== 'meta-sovereign.ms-attachments' ||
        restored.length !== 2 ||
        !restored.some((name) => name.includes('notes.txt')) ||
        !restored.some((name) => name.includes('summary.txt'))
      ) {
        throw new Error(JSON.stringify({ downloads, restored }));
      }
      await target.library.screenshot({ path: `${screenshots}/restored.png` });
      return { downloads, restored };
    } finally {
      await target.context.close();
    }
  } finally {
    await source.context.close();
  }
};

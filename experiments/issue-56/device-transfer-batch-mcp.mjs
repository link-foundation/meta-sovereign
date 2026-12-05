export default async (page, { origin, screenshots, before }) => {
  const context = await page
    .context()
    .browser()
    .newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
    });
  try {
    await context.addInitScript(() => {
      globalThis.localStorage.setItem('metaSovereignLocale', 'en');
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        JSON.stringify({ off: true, v: 5 })
      );
      globalThis.localStorage.setItem(
        'metaSovereignBrowserPeerSyncDisabled',
        'true'
      );
    });
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.origin === origin && !url.pathname.startsWith('/api/')
        ? route.continue()
        : route.abort();
    });
    const tab = await context.newPage();
    tab.setDefaultTimeout(12000);
    await tab.goto(`${origin}/#/settings`);
    await tab.locator('[data-action="device-files-open"]').click();
    const library = tab.locator('[data-archive-device-library]');
    await library.getByText('No saved files on this page.').waitFor();

    const input = library.locator('input[type="file"]');
    const multiple = await input.evaluate((element) => element.multiple);
    if (multiple === before) {
      throw new Error('Unexpected attachment chooser configuration');
    }
    // Dispatch a multi-selection in both versions to compare the handlers.
    // The parent browser picker only lets an owner choose one file.
    await input.evaluate(async (element) => {
      const files = new globalThis.DataTransfer();
      const makeTransfer = async (name, text) => {
        const bytes = new TextEncoder().encode(text);
        const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
        const sha = Array.from(new Uint8Array(digest), (byte) =>
          byte.toString(16).padStart(2, '0')
        ).join('');
        const item = {
          size: bytes.length,
          name,
          path: `/api/media/whatsapp/${sha}.txt`,
        };
        return new globalThis.File(
          [`MS-ATTACHMENT/1\n${JSON.stringify(item)}\n`, bytes],
          `${name}.ms-attachment`
        );
      };
      files.items.add(await makeTransfer('notes.txt', 'first notes'));
      files.items.add(new globalThis.File(['broken'], 'damaged.ms-attachment'));
      files.items.add(await makeTransfer('summary.txt', 'second notes'));
      element.files = files.files;
      element.dispatchEvent(new globalThis.Event('change', { bubbles: true }));
    });
    const success = before
      ? 'Attachment saved on this device.'
      : '2 attachments saved on this device.';
    await library.getByText(success, { exact: true }).waitFor();
    const rejected = library.getByRole('list', {
      name: 'Files that could not be imported',
    });
    if (!before) {
      await rejected.getByText('damaged.ms-attachment').waitFor();
    }
    const rowCount = await library
      .getByRole('button', { name: /^Download ·/ })
      .count();
    if (rowCount !== (before ? 1 : 2)) {
      throw new Error(`The library showed ${rowCount} saved attachments`);
    }
    await library.evaluate((element) =>
      element.scrollIntoView({ block: 'center' })
    );
    await library.screenshot({
      path: `${screenshots}/${before ? 'before' : 'after'}.png`,
    });
    return {
      multiple,
      rowCount,
      saved: success,
      rejected: await rejected.count(),
    };
  } finally {
    await context.close();
  }
};

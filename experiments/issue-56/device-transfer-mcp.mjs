export default async (page, origin, directory, transferPath) => {
  const browser = page.context().browser();
  const newPhone = async () => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      serviceWorkers: 'block',
    });
    await context.addInitScript(() => {
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        JSON.stringify({ off: true, v: 5 })
      );
    });
    await context.route('**/*', (route) =>
      route.request().url().startsWith(`${origin}/`)
        ? route.continue()
        : route.abort()
    );
    const tab = await context.newPage();
    tab.setDefaultTimeout(12000);
    return { context, tab };
  };
  const openLibrary = async (tab) => {
    await tab.goto(`${origin}/#/settings`);
    await tab.locator('[data-action="device-files-open"]').click();
    return tab.locator('[data-archive-device-library]');
  };
  const source = await newPhone();
  const destination = await newPhone();
  try {
    await source.tab.goto(`${origin}/#chat=facebook%3Athread1`);
    await source.tab
      .getByRole('button', { name: 'Keep on this device · cat.png' })
      .click();
    await source.tab
      .getByText('Available offline on this device', { exact: true })
      .waitFor();
    await source.tab.route('**/api/**', (route) => route.abort());
    const sourceLibrary = await openLibrary(source.tab);
    const exportButton = sourceLibrary.getByRole('button', {
      name: 'Export transfer file · cat.png',
    });
    await exportButton.waitFor();
    await sourceLibrary.screenshot({ path: `${directory}/export.png` });
    const [download] = await Promise.all([
      source.tab.waitForEvent('download'),
      exportButton.click(),
    ]);

    await destination.tab.route('**/api/**', (route) => route.abort());
    const library = await openLibrary(destination.tab);
    await library.getByText('No saved files on this page.').waitFor();
    const importButton = library.getByRole('button', {
      name: 'Import transfer file',
      exact: true,
    });
    const [chooser] = await Promise.all([
      destination.tab.waitForEvent('filechooser'),
      importButton.click(),
    ]);
    await download.saveAs(transferPath);
    await chooser.setFiles(transferPath);
    await library.getByText('Attachment saved on this device.').waitFor();
    const restored = library.getByRole('button', {
      name: 'Download · cat.png',
    });
    await restored.waitFor();
    await library.screenshot({ path: `${directory}/restored.png` });
    const [original] = await Promise.all([
      destination.tab.waitForEvent('download'),
      restored.click(),
    ]);
    await library.locator('input[type="file"]').evaluate((input) => {
      const files = new globalThis.DataTransfer();
      files.items.add(new globalThis.File(['broken'], 'invalid.ms-attachment'));
      input.files = files.files;
      input.dispatchEvent(new globalThis.Event('change', { bubbles: true }));
    });
    const error = 'Could not verify or store the attachment transfer.';
    await library.getByText(error, { exact: true }).waitFor();
    await restored.waitFor();
    await library.screenshot({ path: `${directory}/rejected.png` });
    return {
      transferFilename: download.suggestedFilename(),
      originalFilename: original.suggestedFilename(),
      destinationInitiallyEmpty: true,
      savedWithApiBlocked: true,
      invalidFileRejected: true,
      confirmedSourceStillPresent: await exportButton.count(),
      layoutFits: await library.evaluate(
        (element) => element.scrollWidth === element.clientWidth
      ),
    };
  } finally {
    await destination.context.close();
    await source.context.close();
  }
};

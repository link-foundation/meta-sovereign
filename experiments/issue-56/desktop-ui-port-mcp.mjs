export default async (page, { action, local, selected, screenshots }) => {
  const settings = page.locator('.connection-settings');
  const address = settings.getByRole('textbox', { name: 'Server address' });
  const apply = settings.getByRole('button', { name: 'Use this server' });
  const reset = settings.getByRole('button', {
    name: 'Restore automatic discovery',
  });
  await page.context().addInitScript(() => {
    const storage = globalThis.localStorage;
    storage.setItem('metaSovereignLocale', 'en');
    storage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
    storage.setItem('metaSovereignBrowserPeerSyncDisabled', 'true');
  });
  await page.goto(`${local}#/settings`);
  if (action === 'save') {
    await address.fill(selected);
    await Promise.all([page.waitForEvent('load'), apply.click()]);
  }
  if (action === 'new-origin') {
    await apply.waitFor();
    if (await address.inputValue()) {
      throw new Error(
        'The previous origin’s server selection was unexpectedly available'
      );
    }
  } else {
    await reset.waitFor();
    if ((await address.inputValue()) !== selected) {
      throw new Error('The selected server address is missing');
    }
    await page.waitForFunction(
      async (server) => (await globalThis.__msApi?.serverOrigin()) === server,
      selected
    );
  }
  await apply.scrollIntoViewIfNeeded();
  if (action !== 'save') {
    await page.screenshot({ path: `${screenshots}/${action}.png` });
  }
  return {
    action,
    address: await address.inputValue(),
    origin: new URL(page.url()).origin,
  };
};

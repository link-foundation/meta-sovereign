async (page, phase) => {
  const origin = new URL(page.url()).origin;
  const context = page.context();
  await context.addInitScript((fixtureOrigin) => {
    if (globalThis.location.origin === fixtureOrigin) {
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        JSON.stringify({ off: true, v: 5 })
      );
    }
  }, origin);
  await context.route('**/*', (route) =>
    route.request().url().startsWith(`${origin}/`)
      ? route.continue()
      : route.abort()
  );
  await page.setViewportSize({ width: 1200, height: 940 });
  await page.goto(`${origin}/?fixture=${phase}#chat=facebook%3Athread1`);
  const photo = page.locator('img[data-archive-image]');
  await photo.waitFor();
  const card = page.locator('.chat-scroll');
  const capture = async (path) => {
    await card.evaluate((element) => {
      element.scrollTop = 0;
    });
    await card.screenshot({ path });
  };
  const directory = 'docs/screenshots/issue-56-archive-device-copy';
  const button = page.getByRole('button', {
    name: /Keep on this device · cat.png/,
  });
  if (phase === 'before') {
    if (await button.count()) {
      throw new Error('The parent bundle unexpectedly has a copy control');
    }
    await page.waitForFunction(() => {
      const image = globalThis.document.querySelector(
        'img[data-archive-image]'
      );
      return image?.complete && image.naturalWidth === 1;
    });
    await capture(`${directory}/before.png`);
    return { copyControl: false };
  }
  await button.click();
  const receipt = page.getByText('Available offline on this device', {
    exact: true,
  });
  await receipt.waitFor();
  let requests = 0;
  const pattern = '**/api/media/facebook/**';
  const blocked = async (route) => {
    requests++;
    await route.abort();
  };
  await page.route(pattern, blocked);
  try {
    await page.reload();
    await receipt.waitFor();
    await photo.waitFor();
    await page.waitForFunction(() => {
      const image = globalThis.document.querySelector(
        'img[data-archive-image]'
      );
      return (
        image?.complete &&
        image.naturalWidth === 1 &&
        image.src.startsWith('blob:')
      );
    });
    if (requests) {
      throw new Error('The saved picture requested the server route');
    }
    await capture(`${directory}/after.png`);
  } finally {
    await page.unroute(pattern, blocked);
  }
  await page
    .getByRole('button', { name: /Remove device copy · cat.png/ })
    .click();
  await button.waitFor();
  await page.waitForFunction(() => {
    const image = globalThis.document.querySelector('img[data-archive-image]');
    return (
      image?.complete &&
      image.naturalWidth === 1 &&
      image.src.includes('/api/media/')
    );
  });
  return {
    copyControl: true,
    requestsDuringOfflineReload: requests,
    serverCopyAfterRemoval: true,
  };
};

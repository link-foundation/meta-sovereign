async (page, url = page.url()) => {
  const entry = new URL(url);
  const worker = new URL(entry.searchParams.get('worker'));
  await page.context().addInitScript((clientOrigin) => {
    if (globalThis.location.origin === clientOrigin) {
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        JSON.stringify({ off: true, v: 5 })
      );
      globalThis.localStorage.setItem('metaSovereignLocale', 'en');
      globalThis.localStorage.setItem(
        'metaSovereignBrowserPeerSyncDisabled',
        'true'
      );
    }
  }, entry.origin);
  await page.route('**/*', (route) =>
    [entry.origin, worker.origin].includes(
      new URL(route.request().url()).origin
    )
      ? route.continue()
      : route.abort()
  );
  await page.setViewportSize({ width: 390, height: 844 });
  entry.hash = '/automation';
  await page.goto(entry.href);
  const panel = page.locator('[data-question-controls]');
  const browser = panel.locator('[data-browser-answer-controls]');
  const unavailable = browser.getByText(
    'Connect a server with browser answer support to use these controls.',
    { exact: true }
  );
  const open = async () => {
    await panel.locator(':scope > summary').click();
    await browser.locator(':scope > summary').click();
  };
  await open();
  await unavailable.waitFor();
  if ((await browser.locator('[data-browser-answer-inspect]').count()) !== 0) {
    throw new Error('Offline client exposed browser actions');
  }
  await page.getByLabel('Server address', { exact: true }).fill(worker.origin);
  const capabilities = page.waitForResponse(
    (response) =>
      response.url() === `${worker.origin}/api/automations/answers/browser`,
    { timeout: 20000 }
  );
  await page
    .getByRole('button', { name: 'Use this server', exact: true })
    .click();
  await page.waitForFunction(
    (expected) =>
      globalThis.__msApi?.serverOrigin().then((origin) => origin === expected),
    worker.origin
  );
  await open();
  const negotiated = await capabilities;
  const protocol = (await negotiated.allHeaders())['content-type'];
  const permittedOrigin = (await negotiated.allHeaders())[
    'access-control-allow-origin'
  ];
  if (
    !negotiated.ok() ||
    !protocol.startsWith('text/lino') ||
    permittedOrigin !== entry.origin
  ) {
    throw new Error(
      'The worker did not confirm the cross-origin Lino capability'
    );
  }
  await browser.getByLabel('Web-chat reference', { exact: true }).fill('7');
  await browser.locator('[data-browser-answer-inspect]').click();
  await browser.locator('[data-browser-answer-status="review"]').waitFor();
  await browser.getByRole('radio', { name: 'Yes', exact: true }).check();
  await browser.locator('[data-browser-answer-select]').click();
  await browser.locator('[data-browser-answer-status="sent"]').waitFor();
  await browser
    .getByText('Provider message receipt: 102', { exact: true })
    .waitFor();
  const width = await page.evaluate(() => ({
    viewport: globalThis.innerWidth,
    document: document.documentElement.scrollWidth,
  }));
  if (width.document > width.viewport) {
    throw new Error('The browser review overflows the narrow viewport');
  }
  return {
    crossOrigin: worker.origin !== entry.origin,
    protocol,
    receipt: '102',
    width,
  };
};

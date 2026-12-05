const viewportWidth = async (page) => {
  const width = await page.evaluate(() => [
    globalThis.innerWidth,
    globalThis.document.documentElement.scrollWidth,
  ]);
  if (width[1] > width[0]) {
    throw new Error('Worker review overflows the narrow viewport');
  }
  return width;
};

const seedClient = (page, clientOrigin, primary) =>
  page.context().addInitScript(
    ({ clientOrigin, primary }) => {
      if (globalThis.location.origin === clientOrigin) {
        globalThis.localStorage.setItem(
          'metaSovereignTutorial',
          JSON.stringify({ off: true, v: 5 })
        );
        globalThis.localStorage.setItem('metaSovereignLocale', 'en');
        globalThis.localStorage.setItem('metaServer', primary);
      }
    },
    { clientOrigin, primary }
  );

const verifyDisconnect = async (page, client, settings, primaryReady) => {
  await page.goto(`${client}#/settings`);
  await settings.getByRole('button', { name: 'Disconnect worker' }).click();
  await settings.getByLabel('Worker address').waitFor();
  await primaryReady();
  if (await page.evaluate(() => globalThis.__msApi.browserWorkerOrigin)) {
    throw new Error('The worker was still selected after disconnect');
  }
};

export default async (
  page,
  { client, primary, worker, token, screenshots }
) => {
  const clientOrigin = new URL(client).origin;
  const auth = `Bearer ${token}`;
  const requests = [];
  let workerOffline = false;
  await seedClient(page, clientOrigin, primary);
  await page.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url());
    const authorization = route.request().headers().authorization;
    if (authorization && origin !== worker) {
      requests.push('key-leak');
      return route.abort();
    }
    if (origin === worker) {
      if (
        pathname.startsWith('/api/automations/answers/browser') &&
        authorization === auth
      ) {
        requests.push(pathname);
      }
      return workerOffline ? route.abort() : route.continue();
    }
    return [clientOrigin, primary].includes(origin)
      ? route.continue()
      : route.abort();
  });
  const primaryReady = async () => {
    await page.waitForFunction(
      () => typeof globalThis.__msApi?.serverOrigin === 'function'
    );
    const actual = await page.evaluate(() => globalThis.__msApi.serverOrigin());
    if (actual !== primary) {
      throw new Error(`Expected data server ${primary}, got ${actual}`);
    }
  };
  await page.goto(`${client}#/settings`);
  await primaryReady();
  const settings = page.locator('[data-browser-worker-settings]');
  await settings.waitFor();
  await settings
    .getByRole('button', { name: 'Connect worker' })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshots}/setup.png` });
  await settings.getByLabel('Worker address').fill(worker);
  await settings.getByLabel('Worker key').fill('0'.repeat(64));
  await settings.getByRole('button', { name: 'Connect worker' }).click();
  await settings
    .getByRole('alert')
    .getByText('The worker rejected this key.')
    .waitFor();
  await settings.getByLabel('Worker key').fill(token);
  const capabilitiesPromise = page.waitForResponse(
    (response) =>
      response.url() === `${worker}/api/automations/answers/browser` &&
      response.ok()
  );
  await settings.getByRole('button', { name: 'Connect worker' }).click();
  const response = await capabilitiesPromise;
  const headers = await response.allHeaders();
  if (
    headers['access-control-allow-origin'] !== clientOrigin ||
    !headers['content-type'].startsWith('text/lino')
  ) {
    throw new Error(
      'The worker did not negotiate the independent client capability'
    );
  }
  await settings
    .getByText(`Worker configured for this tab at ${worker}.`)
    .waitFor();
  await primaryReady();
  await settings.screenshot({ path: `${screenshots}/configured.png` });

  await page.goto(`${client}#/automation`);
  await primaryReady();
  const panel = page.locator('[data-question-controls]');
  const browser = panel.locator('[data-browser-answer-controls]');
  await panel.locator(':scope > summary').click();
  await browser.locator(':scope > summary').click();
  await browser.getByLabel('Web-chat reference', { exact: true }).fill('7');
  await browser.locator('[data-browser-answer-inspect]').click();
  await browser.locator('[data-browser-answer-status="review"]').waitFor();
  await browser.getByRole('radio', { name: 'Yes', exact: true }).check();
  await browser.locator('[data-browser-answer-select]').click();
  await browser
    .getByText('Provider message receipt: 102', { exact: true })
    .waitFor();
  const inspectionCount = requests.filter((path) =>
    path.endsWith('/inspect')
  ).length;
  const sendCount = requests.filter((path) => path.endsWith('/select')).length;
  if (
    inspectionCount !== 1 ||
    sendCount !== 1 ||
    requests.includes('key-leak')
  ) {
    throw new Error('Browser work was repeated or sent to the wrong origin');
  }
  await browser
    .getByText('Provider message receipt: 102', { exact: true })
    .scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${screenshots}/receipt.png` });

  workerOffline = true;
  await browser
    .getByRole('button', { name: 'Reload browser capabilities' })
    .click();
  await browser
    .getByText(
      'Connect a server with browser answer support to use these controls.'
    )
    .waitFor();
  if (await browser.locator('[data-browser-answer-inspect]').count()) {
    throw new Error('Worker outage exposed an inspection action');
  }
  await primaryReady();

  workerOffline = false;
  await browser
    .getByRole('button', { name: 'Reload browser capabilities' })
    .click();
  await browser
    .getByText('Provider message receipt: 102', { exact: true })
    .waitFor();
  const width = await viewportWidth(page);

  await verifyDisconnect(page, client, settings, primaryReady);
  return {
    primaryConnectionPreserved: true,
    inspectionCount,
    sendCount,
    receipt: '102',
    width,
  };
};

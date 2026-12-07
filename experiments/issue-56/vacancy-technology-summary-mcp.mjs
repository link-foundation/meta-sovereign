async (originalPage) => {
  const origin = new URL(originalPage.url()).origin;
  const browser = originalPage.context().browser();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const errors = [];
  let analyses = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname === '/api/vacancies/technology-analyze'
    ) {
      analyses++;
    }
  });
  try {
    await page.addInitScript(() => {
      globalThis.localStorage.setItem('metaSovereignLocale', 'en');
      globalThis.localStorage.setItem(
        'metaSovereignTutorial',
        '{"off":true,"v":5}'
      );
      globalThis.localStorage.setItem('metaSovereignEffects', 'on');
    });
    await page.goto(`${origin}/#/cv`);
    const view = page.locator('[data-vacancy-technologies]');
    const resume = view.locator('[data-technology-field="resume"]');
    await resume.locator('option').nth(1).waitFor({ state: 'attached' });
    await resume.selectOption({ index: 1 });
    const analyze = view.locator('[data-technology-action="analyze"]');
    await analyze.focus();
    await page.keyboard.press('Enter');
    const report = view.locator('[data-technology-report]');
    await report.waitFor();
    const fingerprint = await report.getAttribute('data-technology-report');
    await page.reload();
    await view.locator(`[data-technology-report="${fingerprint}"]`).waitFor();
    await report.locator('[data-technology-statistics] > summary').click();
    const review = report.locator('[data-technology-review-summary]');
    await review.locator(':scope > summary').click();
    await review
      .locator('[data-technology-review="spellingSuggestions"] > summary')
      .click();
    const similar = (await review.innerText()).includes(
      'Kubernets → Kubernetes (1)'
    );
    const phoneFits = await page.evaluate(
      () => document.documentElement.scrollWidth <= globalThis.innerWidth
    );
    if (!similar || !phoneFits || analyses !== 1 || errors.length) {
      throw new Error(JSON.stringify({ similar, phoneFits, analyses, errors }));
    }
    return { analyses, recovered: true, similar, phoneFits, errors };
  } finally {
    await context.close();
  }
};

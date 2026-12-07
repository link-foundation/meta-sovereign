async (page) => {
  const location = new URL(page.url());
  const form = location.searchParams.get('fixture');
  const format = location.searchParams.get('source');
  const prefix = format ? `${format}-` : '';
  const url = new URL(`/${prefix}source-redirect`, form).href;
  const imageTypes = {
    image: 'image/png',
    photo: 'image/jpeg',
    webp: 'image/webp',
    scan: 'image/png',
  };
  const imageType = imageTypes[format];
  const image = Boolean(imageType);
  const extension =
    { image: '.png', photo: '.jpg', webp: '.webp', scan: '.pdf' }[format] ?? '';
  const finalUrl = new URL(`/${prefix}instructions${extension}`, form).href;
  const requests = [];
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.startsWith('/api/forms/assignment/')) {
      requests.push(pathname.split('/').at(-1));
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      '{"off":true,"v":5}'
    );
  });
  await page.goto(`${location.origin}/#/forms`);
  await page.locator('[data-form-url]').fill(form);
  await page.locator('[data-form-slot]').fill('linked-mcp');
  await page.locator('[data-action="open-form-review"]').click();
  await page.locator('[data-review-action="read"]').click();
  await page
    .locator('[data-form-profile]')
    .selectOption('qa-profile:forms-fixture');
  await page.locator('[data-action="plan-form"]').click();
  const publisher = page.locator(
    '[data-form-assignment] [data-assignment-publisher]'
  );
  await publisher
    .locator('[data-assignment-publish-input="target"]')
    .fill('fixture-owner/linked-task');
  const draft = publisher.locator('[data-action="draft-assignment"]');
  const disabledBeforeSelection = await draft.isDisabled();
  const choice = publisher.locator(
    '[data-assignment-publish-input="detected-source"]'
  );
  const choices = await choice
    .locator('option')
    .evaluateAll((options) => options.map((option) => option.value));
  await choice.selectOption(url);
  const selected = await publisher
    .locator('[data-assignment-publish-input="source"]')
    .inputValue();
  let disabledBeforeTranscription;
  if (image) {
    await publisher
      .locator('[data-action="inspect-assignment-source"]')
      .click();
    const preview = publisher.locator('[data-assignment-image-review]');
    const picture = preview.locator('img');
    await picture.waitFor();
    if (
      !(await picture.getAttribute('src')).startsWith(
        `data:${imageType};base64,`
      )
    ) {
      throw new Error('Review did not use the captured image');
    }
    disabledBeforeTranscription = await draft.isDisabled();
    await preview
      .locator('textarea')
      .fill(
        'Assess the warehouse inventory process. Include a weekly audit schedule and assign responsibility for incomplete records.'
      );
  }
  const requestsBeforeDraft = requests.length;
  await draft.click();
  const evidence = publisher.locator('[data-assignment-source-evidence]');
  await evidence.waitFor();
  const resolved = await evidence.locator('a').getAttribute('href');
  const evidenceText = await evidence.locator('a').textContent();
  const width = await page.evaluate(() => ({
    viewport: globalThis.innerWidth,
    content: globalThis.document.documentElement.scrollWidth,
  }));
  await page.locator('[data-review-action="close"]').click();
  await page.locator('[data-form-review]').waitFor({ state: 'detached' });
  const result = {
    disabledBeforeSelection,
    disabledBeforeTranscription,
    choices,
    selected,
    requestsBeforeDraft,
    resolved,
    evidenceText,
    requests,
    width,
    errors,
  };
  if (
    !disabledBeforeSelection ||
    choices.join('|') !== `|${url}` ||
    selected !== url ||
    requestsBeforeDraft !== (image ? 1 : 0) ||
    resolved !== finalUrl ||
    (format === 'pdf' && !evidenceText.startsWith('PDF text used')) ||
    (image &&
      (!disabledBeforeTranscription ||
        !evidenceText.startsWith(
          format === 'scan'
            ? 'Reviewed PDF scan transcription'
            : 'Reviewed image transcription'
        ))) ||
    requests.join(',') !== (image ? 'sources,draft' : 'draft') ||
    width.content > width.viewport ||
    errors.length
  ) {
    throw new Error(JSON.stringify(result));
  }
  return result;
};

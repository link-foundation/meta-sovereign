import { mcpInspectionCode } from './mcp-inspection-code.mjs';

const inspect = async (page, { base, screenshot }) => {
  await page.context().clearPermissions();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    globalThis.localStorage.setItem('metaSovereignLocale', 'en');
    globalThis.localStorage.setItem(
      'metaSovereignTutorial',
      JSON.stringify({ off: true, v: 5 })
    );
  });
  const exceptions = [];
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.goto(`${base}/#/automation`);
  await page
    .locator('[data-automation="automation:model-chat"]')
    .first()
    .click();
  const preview = page.locator('form.automation-editor').getByRole('button', {
    name: 'Preview',
    exact: true,
  });
  await preview.click();
  const plan = page.locator('.automation-plan');
  const status = plan.locator('[data-answer-model-state="refused"]');
  await status.waitFor();
  const copy = await status.innerText();
  const draft = plan.locator('blockquote');
  const held = await draft.innerText();
  if (
    !copy.includes('Configure Claude Code API or model provider credentials') ||
    held !== '1. My English level is B2.\n2. {{answer:2}}'
  ) {
    throw new Error(
      'Authentication failure did not preserve the mixed review.'
    );
  }
  await plan.scrollIntoViewIfNeeded();
  await page.screenshot({ path: screenshot });
  await preview.click();
  await plan
    .getByText('2. I build accessible browser interfaces.', { exact: false })
    .waitFor();
  const recovered = await draft.innerText();
  const widths = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    globalThis.innerWidth,
  ]);
  if (
    recovered !==
      '1. My English level is B2.\n2. I build accessible browser interfaces.' ||
    (await status.count()) ||
    widths[0] !== widths[1] ||
    exceptions.length
  ) {
    throw new Error('Preview did not recover with the prior approved answer.');
  }
  return { copy, held, recovered, widths, exceptions };
};

console.log(
  mcpInspectionCode(inspect, {
    base: process.argv[2],
    screenshot: process.argv[3],
  })
);

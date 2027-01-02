import assert from 'node:assert/strict';
import { workspaceFixture } from '../../../experiments/issue-100/workspace-fixture.mjs';
import {
  TUTORIAL_STORAGE_KEY,
  TUTORIAL_VERSION,
} from '../../src/web/tutorial.js';
import { decodeWire } from '../../src/transport/lino.js';
import { watchFixturePages } from './e2e-page-errors.mjs';

const discussion = async (page) => {
  const draft = page.locator('.chat-composer-row textarea');
  await draft.fill('Private unsent notes');
  await page.locator('[data-chat-tree]').click();
  const branch = page.locator('[data-chat-branch=provider]').first();
  await branch.press('ArrowLeft');
  assert.equal(await branch.getAttribute('aria-expanded'), 'false');
  await branch.press('ArrowRight');
  await page.locator('[data-action=chat-more]').click();
  await page.locator('[data-action=discussion-open]').click();
  const dialog = page.locator('[data-discussion]');
  await dialog.locator('select').selectOption('telegram:222');
  await dialog.locator('textarea').fill('Please check');
  assert.equal(await dialog.locator('output').innerText(), 'Please check');
  await dialog.getByRole('checkbox').last().check();
  const preview = await dialog.locator('output').innerText();
  assert.match(preview, /project notes/);
  await dialog.locator('select').selectOption('agent');
  await dialog.getByRole('button').last().click();
  const agent = page.locator('.workspace-agents');
  assert.equal(await agent.locator('textarea').inputValue(), preview);
  if (process.platform !== 'win32') {
    const [response] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/workspace-agents') &&
          r.request().method() === 'POST'
      ),
      agent.locator('.primary').click(),
    ]);
    if (process.env.CI_BROWSER_DEBUG === '1') {
      const origin = await response.request().headerValue('origin');
      console.log('[workspace] agent POST', response.status(), {
        sameOrigin: origin === new URL(page.url()).origin,
        opaqueOrigin: origin === 'null',
      });
    }
    assert.equal(
      response.status(),
      200,
      'agent POST must pass the same-origin check'
    );
    await agent.getByText('Test reply from the workspace fixture.').waitFor();
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-action=chat-more]').click();
  await page.locator('[data-action=discussion-open]').click();
  await dialog.locator('select').selectOption('telegram:222');
  await dialog.locator('textarea').fill('Please check');
  await dialog.getByRole('checkbox').last().check();
  await dialog.locator('textarea').last().fill('Redacted');
  const sent = page.waitForResponse(
    (res) => res.url().endsWith('/api/send') && res.status() !== 428
  );
  await dialog.getByRole('button').last().click();
  const response = await sent;
  const receipt = decodeWire(
    await response.body(),
    response.headers()['content-type']
  );
  assert.equal(receipt.status, 'sent', receipt.error);
  assert.equal(receipt.link.chat, '222');
  assert.equal(receipt.link.body, 'Please check\n\n> Redacted');
  await page.keyboard.press('Escape');
  assert.equal(await draft.inputValue(), 'Private unsent notes');
};

const customize = async (page) => {
  await page.locator('[data-action=workspace]').click();
  await page.locator('#workspace-panel input[value=vasyaapp]').check();
  const bubble = page.locator('.bubble').first();
  const padding = (node) => globalThis.getComputedStyle(node).padding;
  assert.equal(await bubble.evaluate(padding), '6px 10px 6px 12px');
  await page.locator('#workspace-tab-inspect').click();
  await page.getByText('Pick element', { exact: true }).click();
  const heading = page.locator('.topbar h1');
  await heading.click();
  await page.getByLabel('Padding (px)', { exact: true }).fill('6');
  assert.equal(await heading.evaluate(padding), '6px');
  await page.locator('#workspace-tab-layout').click();
  await page.getByLabel('Move Directory down').click();
  await page.locator('html[data-directory-right]').waitFor();
  await page.reload();
  await page
    .locator('html[data-directory-right][data-skin=vasyaapp]')
    .waitFor();
  assert.equal(await heading.evaluate(padding), '6px');
  await page.locator('[data-action=workspace]').click();
  await page.locator('#workspace-tab-inspect').click();
  await page.getByText('Reset all element styles').click();
  assert.notEqual(await heading.evaluate(padding), '6px');
  await page.locator('#workspace-tab-layout').click();
  await page.getByLabel('Reset Chat columns').click();
  await page.locator('html:not([data-directory-right])').waitFor();
  if (process.platform !== 'win32') {
    await page.getByText('Customize with instructions').click();
    await page.getByText('Find enabled agents').click();
    await page.getByLabel('Instruction mode').selectOption('codex');
    await page.getByLabel('Workspace instructions').fill('Make gaps smaller');
    await page.getByText('Ask codex for preview').click();
    await page.getByText('Apply changes').waitFor();
    assert.equal(await page.locator('html').getAttribute('data-overrides'), '');
    await page.getByText('Apply changes').click();
    await page.locator('html[data-overrides=gap]').waitFor();
    await page.getByText('Customize with instructions').click();
  }
};

const tools = async (page) => {
  await page.route('**/terminal.min.js', (route) => route.abort(), {
    times: 1,
  });
  await page.locator('#workspace-tab-terminal').click();
  await page.getByText('Tool unavailable. Retry').click();
  const terminal = page.frameLocator('#workspace-panel-terminal iframe');
  const prompt = terminal.getByLabel('Workspace command');
  await prompt.fill('echo hello > notes.md');
  await prompt.press('Enter');
  await page.locator('#workspace-tab-monaco').click();
  const editor = page.frameLocator('#workspace-panel-monaco iframe');
  const open = () =>
    editor.getByLabel('Open workspace file').selectOption('notes.md');
  await open();
  await editor.locator('.view-lines').getByText('hello').first().waitFor();
  await page.locator('#workspace-tab-terminal').click();
  await prompt.fill('echo again >> notes.md');
  await prompt.press('Enter');
  await page.locator('#workspace-tab-monaco').click();
  await editor.locator('.view-lines').getByText('again').first().waitFor();
  await page.reload();
  await page.locator('[data-action=workspace]').click();
  await page.locator('#workspace-tab-monaco').click();
  await open();
  await editor.locator('.view-lines').getByText('again').first().waitFor();
};

const operatorEmail = async (page, base) => {
  await page.locator('[data-action=workspace]').click();
  await page.goto(`${base}/#operator`);
  const card = page.locator('[data-operator-chat="email:team@example.test"]');
  const bubble = card.locator('.bubble').first();
  assert.equal(
    await bubble.evaluate((node) => globalThis.getComputedStyle(node).padding),
    '6px 10px 6px 12px'
  );
  await card.locator('.chat-composer-row textarea').fill('Review for Studio');
  await card.locator('.chat-composer-row .send').click({ button: 'right' });
  const sent = page.waitForResponse(
    (res) => res.url().endsWith('/api/send') && res.status() !== 428
  );
  await page.getByText('Send with app reply ID', { exact: true }).click();
  const response = await sent;
  const receipt = decodeWire(
    await response.body(),
    response.headers()['content-type']
  );
  assert.equal(receipt.status, 'sent', receipt.error);
  assert.equal(receipt.link.chat, 'team@example.test');
  assert.match(
    receipt.link.body,
    /^Review for Studio\n\n\[meta-sovereign\/1 [0-9a-f]{20}\]$/
  );
  await card
    .locator('.bubble')
    .filter({ hasText: 'Review for Studio' })
    .waitFor();
};

export const verifyWorkspace = async (browser) => {
  const fixture = await workspaceFixture();
  const errors = [];
  const context = await browser.newContext({
    locale: 'en',
    viewport: { width: 1360, height: 850 },
  });
  try {
    watchFixturePages(context, browser, fixture.base, errors);
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    await page.addInitScript(
      ([key, v]) => {
        globalThis.localStorage.setItem(key, JSON.stringify({ off: true, v }));
      },
      [TUTORIAL_STORAGE_KEY, TUTORIAL_VERSION]
    );
    const response = await page.goto(`${fixture.base}/#chat`);
    assert.match(
      response.headers()['content-security-policy'],
      /style-src 'self';/
    );
    await discussion(page);
    await customize(page);
    await tools(page);
    await operatorEmail(page, fixture.base);
    assert.deepEqual(errors, []);
    return { liveProviders: false, pageErrors: 0 };
  } finally {
    await context.close();
    await fixture.close();
  }
};

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLayout } from '../src/web/workspace-layout-model.js';
import {
  instructionPrompt,
  proposeInstructions,
} from '../src/web/workspace-instructions-model.js';

test('local and agent commands produce a preview without mutating layout', () => {
  const layout = normalizeLayout();
  const proposal = proposeInstructions(
    'skin t3-code; theme dark\nfont serif\ngap 4px\naccent #0088ff\nmargin reset\nmove chat.conversation before chat.side\nhide chat.side',
    { layout }
  );
  assert.deepEqual(layout, normalizeLayout());
  assert.equal(proposal.originalLayout, JSON.stringify(layout));
  assert.deepEqual(proposal.layout.chat, {
    order: ['conversation', 'side'],
    hidden: ['side'],
  });
  assert.equal(proposal.skin, 't3-code');
  assert.equal(proposal.theme, 'dark');
  assert.deepEqual(proposal.overrides, {
    font: 'serif',
    gap: 4,
    accent: '#0088ff',
    margin: null,
  });
  assert.equal(proposal.commands.length, 8);
});

test('element styles use only the current inspector target', () => {
  const selector = 'body button.private';
  const context = { selector, layout: { private: 'secret' } };
  const prompt = instructionPrompt('Increase padding', context);
  assert.doesNotMatch(prompt, /private|secret/);
  assert.match(prompt, /Increase padding/);
  assert.match(prompt, /selected/);
  const result = proposeInstructions(
    'selected padding 40px\nselected color reset',
    context
  );
  assert.equal(result.selector, selector);
  assert.deepEqual(result.styles, { padding: '40px', color: null });
  assert.throws(() => proposeInstructions('selected gap 6px', {}));
});

test('invalid replies reject the whole proposal, including valid prefixes', () => {
  const context = { layout: normalizeLayout(), selector: 'body button' };
  for (const input of [
    'hide chat.conversation',
    'move chat.side before shell.body',
    'hide __proto__.constructor',
    'gap 0',
    'fontSize 16rem',
    'accent url(x)',
    '__proto__ reset',
    'skin unknown',
    'theme dark extra',
    'selected padding 200px',
    'selected position reset',
    'selected color #fff!important',
    'selected button color #ffee00',
    '<script>alert(1)</script>',
  ]) {
    assert.throws(
      () => proposeInstructions(`hide chat.side\n${input}`, context),
      /Command 2/,
      input
    );
    assert.deepEqual(context.layout, normalizeLayout());
  }
  for (const input of ['', ';', 'theme dark\n'.repeat(25), 'x'.repeat(4097)]) {
    assert.throws(() => proposeInstructions(input, context));
  }
});

test('the editor defaults to local commands and keeps apply hidden until review', async () => {
  const { default: React } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { WorkspaceInstructions } =
    await import('../src/web/workspace-instructions.js');
  const html = renderToStaticMarkup(React.createElement(WorkspaceInstructions));
  assert.match(html, /Local commands/);
  assert.match(html, /Find enabled agents/);
  assert.match(html, /Preview changes/);
  assert.doesNotMatch(html, /Apply changes/);
});

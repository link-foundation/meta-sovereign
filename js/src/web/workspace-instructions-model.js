// A closed vocabulary shared by the local editor and agent responses.
// No executable code, user-supplied selectors or arbitrary CSS.
import { SKINS, THEME_MODES } from '../configuration/ui-defaults.js';
import {
  DIMENSIONS,
  COLORS,
  FONTS,
  normalizeAppearanceOverrides,
} from './appearance-overrides.js';
import { fields, validStyle } from './workspace-inspector-model.js';
import { layoutGroups } from './workspace-layout-model.js';

export const instructionHelp = ({ selector }) =>
  [
    `skin <${SKINS.join('|')}>`,
    `theme <${THEME_MODES.join('|')}>`,
    `palette <${SKINS.join('|')}>`,
    `font <${Object.keys(FONTS).join('|')}>`,
    ...Object.entries(DIMENSIONS).map(
      ([key, [min, max]]) => `${key} <${min}-${max}px>`
    ),
    ...COLORS.map((key) => `${key} #rrggbb`),
    'Use reset as the value to clear a global override (except skin and theme).',
    'show group.block or hide group.block',
    'move group.block before group.block (within one group)',
    'Selecting a skin preserves existing overrides. Use palette reset to restore its colors.',
    ...Object.entries(layoutGroups).map(
      ([group, { blocks, required = [] }]) =>
        `${group} blocks = ${Object.keys(blocks).join(', ')}${required.length ? ` (cannot hide ${required.join(', ')})` : ''}`
    ),
    'Examples include hide chat.side and move chat.conversation before chat.side.',
    ...(selector
      ? [
          'selected <margin|padding|gap|border-radius|font-size> <pixels e.g. 8px>',
          'selected <color|background-color|border-color> #rrggbb',
          'selected font-family <system-ui|serif|sans-serif|monospace>',
          'Use reset as the value to clear a selected style.',
        ]
      : []),
  ].join('\n');

export const instructionPrompt = (request, context) =>
  [
    'Translate the request into workspace settings. Return only one command per line, at most 24 lines. No prose or Markdown. Return unsupported if unable. Do not run tools or edit files.',
    instructionHelp(context),
    JSON.stringify({ request }),
  ].join('\n');

const overrideValue = (key, value) => {
  const dimension = Object.hasOwn(DIMENSIONS, key);
  if (
    value === 'reset' &&
    (dimension || COLORS.includes(key) || ['font', 'palette'].includes(key))
  ) {
    return null;
  }
  const parsed =
    dimension && /^\d{1,2}(px)?$/.test(value)
      ? Number(value.replace(/px$/, ''))
      : value;
  const valid = normalizeAppearanceOverrides({ [key]: parsed });
  if (!Object.hasOwn(valid, key)) {
    throw new Error('Check the setting name and value.');
  }
  return valid[key];
};

const validAnchor = (order, target, group, block) => {
  const anchor = target?.split('.')[1];
  return target === `${group}.${anchor}` &&
    anchor !== block &&
    order.includes(anchor)
    ? anchor
    : null;
};

const editBlock = (words, layout) => {
  const [command, path, relation, target] = words;
  const [group, block] = (path || '').split('.');
  if (
    path !== `${group}.${block}` ||
    !Object.hasOwn(layoutGroups, group) ||
    !layout[group].order.includes(block)
  ) {
    throw new Error('Choose a listed group and block.');
  }
  const item = layout[group];
  if (command === 'move') {
    const anchor = validAnchor(item.order, target, group, block);
    if (words.length !== 4 || relation !== 'before' || !anchor) {
      throw new Error('Move a block before another in the same group.');
    }
    item.order.splice(item.order.indexOf(block), 1);
    item.order.splice(item.order.indexOf(anchor), 0, block);
    return;
  }
  if (
    words.length !== 2 ||
    (command === 'hide' && layoutGroups[group].required?.includes(block))
  ) {
    throw new Error('Check the block name. Required blocks must stay visible.');
  }
  item.hidden = item.hidden.filter((name) => name !== block);
  if (command === 'hide') {
    item.hidden.push(block);
  }
};

const addCommand = (proposal, words, context) => {
  const [key, value, style] = words;
  if (['show', 'hide', 'move'].includes(key)) {
    proposal.layout ??= globalThis.structuredClone(context.layout);
    editBlock(words, proposal.layout);
  } else if (key === 'selected') {
    if (
      !context.selector ||
      words.length !== 3 ||
      !Object.hasOwn(fields, value) ||
      (style !== 'reset' && !validStyle(value, style))
    ) {
      throw new Error('Select an element and check its style.');
    }
    proposal.selector = context.selector;
    proposal.styles[value] = style === 'reset' ? null : style;
  } else if (words.length !== 2) {
    throw new Error('Use one command per line.');
  } else if (key === 'skin' && SKINS.includes(value)) {
    proposal.skin = value;
  } else if (key === 'theme' && THEME_MODES.includes(value)) {
    proposal.theme = value;
  } else {
    proposal.overrides[key] = overrideValue(key, value);
  }
};

export const proposeInstructions = (source, context) => {
  if (source === 'unsupported') {
    throw new Error(
      'The agent could not translate this request. Try the listed commands.'
    );
  }
  if (typeof source !== 'string' || !source.trim() || source.length > 4096) {
    throw new Error('Expected commands up to 4096 characters.');
  }
  const lines = source
    .trim()
    .split(/[;\n]+/)
    .filter((line) => line.trim());
  if (!lines.length || lines.length > 24) {
    throw new Error('Use 1 to 24 commands.');
  }
  const proposal = { overrides: {}, styles: {}, commands: [] };
  for (const line of lines) {
    const words = line.trim().split(/\s+/);
    try {
      addCommand(proposal, words, context);
    } catch (error) {
      throw new Error(
        `Command ${proposal.commands.length + 1}. ${error.message}`,
        { cause: error }
      );
    }
    proposal.commands.push(words.join(' '));
  }
  if (proposal.layout) {
    proposal.originalLayout = JSON.stringify(context.layout);
  }
  return proposal;
};

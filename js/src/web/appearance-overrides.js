import { SKINS } from '../configuration/ui-defaults.js';

export const FONTS = {
  system: 'system-ui, sans-serif',
  inter: 'Inter, system-ui, sans-serif',
  serif: 'Newsreader, Georgia, serif',
  mono: 'ui-monospace, Menlo, Consolas, monospace',
  humanist: 'Optima, Candara, Calibri, sans-serif',
};

export const DIMENSIONS = {
  padding: [0, 24],
  margin: [0, 24],
  gap: [2, 24],
  radius: [0, 24],
  fontSize: [12, 22],
};
export const COLORS = ['accent', 'background', 'text'];

// Both stored preferences and visual edits cross this boundary. Never parse
// arbitrary CSS from storage or allow users to supply property names.
export const normalizeAppearanceOverrides = (input) => {
  const valid = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return valid;
  }
  if (SKINS.includes(input.palette)) {
    valid.palette = input.palette;
  }
  if (typeof input.font === 'string' && Object.hasOwn(FONTS, input.font)) {
    valid.font = input.font;
  }
  for (const [key, [min, max]] of Object.entries(DIMENSIONS)) {
    const value = input[key];
    if (Number.isInteger(value) && value >= min && value <= max) {
      valid[key] = value;
    }
  }
  for (const key of COLORS) {
    const value = input[key];
    if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) {
      valid[key] = value;
    }
  }
  return valid;
};

const rem = (px) => (px === undefined ? null : `${px / 16}rem`);

export const applyOverrides = (root, skin, options) => {
  const values = normalizeAppearanceOverrides(options);
  root.dataset.skin = values.palette ?? skin;
  root.dataset.preset = skin;
  root.dataset.overrides = Object.keys(values).join(' ');
  if (!root.style) {
    return;
  }
  const {
    font,
    padding,
    margin,
    gap,
    radius,
    fontSize,
    accent,
    text,
    background,
  } = values;
  const properties = {
    '--interface-font': FONTS[font],
    '--interface-size': rem(fontSize),
    '--workspace-padding': rem(padding),
    '--workspace-margin': rem(margin),
    '--control-pad':
      padding === undefined
        ? null
        : `min(0.4rem, ${rem(padding)}) ${rem(padding)}`,
    '--control-gap': rem(gap),
    '--radius': rem(radius),
    '--bubble-radius': rem(radius),
    '--bubble-tail': rem(radius),
    '--workspace-accent': accent,
    '--accent-bg': accent && `${accent}22`,
    '--bg': background,
    '--chat-bg': background,
    '--text': text,
    '--bubble-in-text': text,
  };
  for (const [key, value] of Object.entries(properties)) {
    if (value) {
      root.style.setProperty(key, value);
    } else {
      root.style.removeProperty(key);
    }
  }
};

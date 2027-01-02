import React from 'react';
import { SKINS } from './appearance.js';
import { COLORS, DIMENSIONS, FONTS } from './appearance-overrides.js';
import { useT } from './i18n.js';

const el = React.createElement;
const fallback = { accent: '#238636', background: '#ffffff', text: '#1f2328' };

export const AppearanceControls = ({ appearance }) => {
  const t = useT();
  const { overrides = {}, setOverrides } = appearance;
  const label = (key) => t(`settings.appearance.${key}`);
  const field = (key, control) => el('label', { key }, label(key), control);
  const select = (key, options, title) =>
    field(
      key,
      el(
        'select',
        {
          value: overrides[key] ?? '',
          'data-action': `appearance-${key}`,
          onChange: (event) =>
            setOverrides({
              [key]:
                event.target.value === ''
                  ? null
                  : options[event.target.selectedIndex - 1],
            }),
        },
        [
          el('option', { key: '', value: '' }, label('inherit')),
          ...options.map((value) =>
            el('option', { key: value, value }, title(value))
          ),
        ]
      )
    );
  return el('fieldset', { className: 'appearance-controls' }, [
    el('legend', { key: 'title' }, label('custom')),
    select('palette', SKINS, (skin) => t(`settings.skin.${skin}`)),
    select('font', Object.keys(FONTS), (font) => label(font)),
    ...Object.entries(DIMENSIONS).map(([key, [min, max]]) =>
      select(
        key,
        Array.from({ length: max - min + 1 }, (_, index) => min + index),
        (value) => `${value} px`
      )
    ),
    ...COLORS.map((key) =>
      el('div', { key, className: 'appearance-color' }, [
        el(
          'label',
          { key: 'label' },
          label(key),
          el(
            'span',
            { className: `appearance-swatch swatch-${key}` },
            el('input', {
              type: 'color',
              'data-action': `appearance-${key}`,
              value: overrides[key] ?? fallback[key],
              onChange: (event) => setOverrides({ [key]: event.target.value }),
            })
          )
        ),
        el(
          'button',
          {
            key: 'clear',
            type: 'button',
            disabled: !overrides[key],
            'aria-label': `${label(key)} — ${label('inherit')}`,
            onClick: () => setOverrides({ [key]: null }),
          },
          label('inherit')
        ),
      ])
    ),
  ]);
};

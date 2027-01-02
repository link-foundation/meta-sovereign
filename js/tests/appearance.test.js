// Issue #31 / PR #34: automatic dark/light/system/auto themes and skins
// after the messaging apps (t3.codes by default, Telegram, WhatsApp,
// Signal), chosen in Settings → Appearance.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { LocaleContext, translate } from '../src/web/i18n.js';
import {
  SKINS,
  SKIN_KEY,
  THEME_KEY,
  THEME_MODES,
  readAppearance,
  readAppearanceOverrides,
  resetAppearance,
  setAppearanceOverrides,
  setSkin,
  resolveTheme,
} from '../src/web/appearance.js';
import { applyOverrides } from '../src/web/appearance-overrides.js';
import { AppearanceSettings } from '../src/web/settings-view.js';

test('resolveTheme: explicit, system and auto by the hour', () => {
  assert.equal(resolveTheme('light', { prefersDark: true }), 'light');
  assert.equal(resolveTheme('dark'), 'dark');
  assert.equal(resolveTheme('system', { prefersDark: true }), 'dark');
  assert.equal(resolveTheme('system', { prefersDark: false }), 'light');
  assert.equal(resolveTheme('auto', { hour: 6 }), 'dark');
  assert.equal(resolveTheme('auto', { hour: 7 }), 'light');
  assert.equal(resolveTheme('auto', { hour: 18, prefersDark: true }), 'light');
  assert.equal(resolveTheme('auto', { hour: 19 }), 'dark');
  assert.equal(resolveTheme('anything', { prefersDark: true }), 'dark');
});

test('readAppearance: stored choices, defaults for unknown values', () => {
  const from = (values) => (key) => values[key] ?? null;
  assert.deepEqual(readAppearance(from({})), { mode: 'system', skin: 't3' });
  assert.deepEqual(
    readAppearance(from({ [THEME_KEY]: 'auto', [SKIN_KEY]: 'telegram' })),
    { mode: 'auto', skin: 'telegram' }
  );
  // The header toggle has always stored "dark"/"light" under this key.
  assert.equal(readAppearance(from({ [THEME_KEY]: 'dark' })).mode, 'dark');
  assert.deepEqual(
    readAppearance(from({ [THEME_KEY]: 'neon', [SKIN_KEY]: 'icq' })),
    { mode: 'system', skin: 't3' }
  );
});

test('every skin but the default has light and dark colours in the application stylesheets', () => {
  const css = ['app.css', 'workspace-skins.css']
    .map((file) =>
      readFileSync(new URL(`../src/web/${file}`, import.meta.url), 'utf8')
    )
    .join('\n');
  for (const skin of SKINS.filter((s) => s !== 't3')) {
    assert.match(css, new RegExp(`:root\\[data-skin='${skin}'\\] \\{`), skin);
    assert.match(
      css,
      new RegExp(`:root\\[data-skin='${skin}'\\]\\[data-theme='dark'\\]`),
      skin
    );
  }
});

const render = (appearance, locale = 'en') =>
  renderToStaticMarkup(
    React.createElement(
      LocaleContext.Provider,
      {
        value: {
          locale,
          setLocale: () => {},
          t: (k, v) => translate(locale, k, v),
        },
      },
      React.createElement(AppearanceSettings, { appearance })
    )
  );

test('Settings → Appearance: every mode and skin, the current one checked', () => {
  const html = render({
    mode: 'auto',
    skin: 'whatsapp',
    setMode: () => {},
    setSkin: () => {},
  });
  assert.match(html, /<h3 id="appearance-title">Appearance<\/h3>/);
  for (const mode of THEME_MODES) {
    assert.match(html, new RegExp(`value="${mode}"`));
  }
  for (const skin of SKINS) {
    assert.match(html, new RegExp(`value="${skin}"`));
  }
  assert.match(html, /checked="" value="auto"\/> Auto: light by day/);
  assert.match(html, /checked="" value="whatsapp"\/> Like WhatsApp/);
  assert.match(html, /Like t3.codes \(default\)/);
  const ru = render({ mode: 'system', skin: 't3' }, 'ru');
  assert.match(ru, /Внешний вид/);
  assert.match(ru, /Как в системе/);
  assert.match(ru, /Как в Telegram/);
});

test('overrides reject unknown CSS, out-of-range dimensions and malformed storage', () => {
  assert.deepEqual(
    readAppearanceOverrides(() => '{broken'),
    {}
  );
  assert.deepEqual(
    readAppearanceOverrides(() =>
      JSON.stringify({
        padding: 0,
        margin: -1,
        gap: 0,
        radius: 25,
        fontSize: '14',
        font: 'constructor',
        palette: 'unlisted',
        accent: 'url(https://invalid)',
        background: '#123ABC',
        '--text': '#111111',
      })
    ),
    { padding: 0, background: '#123ABC' }
  );
});

test('palette and dimensions apply independently and leave cloud theme and scale alone', () => {
  const vars = new Map([
    ['--chat-font-size', '1.25rem'],
    ['--accent', '#123456'],
  ]);
  const root = {
    dataset: {},
    style: {
      setProperty: (name, value) => vars.set(name, value),
      removeProperty: (name) => vars.delete(name),
    },
  };
  applyOverrides(root, 'vasyaapp', {
    palette: 'grove',
    padding: 0,
    margin: 8,
    font: 'mono',
    accent: '#ab3412',
  });
  assert.equal(root.dataset.preset, 'vasyaapp');
  assert.equal(root.dataset.skin, 'grove');
  assert.equal(vars.get('--workspace-padding'), '0rem');
  assert.equal(vars.get('--workspace-margin'), '0.5rem');
  assert.match(vars.get('--interface-font'), /monospace/);
  applyOverrides(root, 'vasyaapp', {});
  assert.equal(root.dataset.skin, 'vasyaapp');
  assert.deepEqual(
    [...vars],
    [
      ['--chat-font-size', '1.25rem'],
      ['--accent', '#123456'],
    ]
  );
});

test('skin switches retain independent choices until a field or the entire appearance is reset', () => {
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    'localStorage'
  );
  const storage = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  });
  try {
    resetAppearance();
    setAppearanceOverrides({ palette: 'iris', margin: 12, padding: 4 });
    setSkin('vasyaapp');
    setAppearanceOverrides({ padding: null, font: 'serif', margin: 1000 });
    assert.deepEqual(readAppearanceOverrides(), {
      palette: 'iris',
      margin: 12,
      font: 'serif',
    });
    assert.equal(readAppearance().skin, 'vasyaapp');
    resetAppearance();
    assert.equal(storage.size, 0);
  } finally {
    resetAppearance();
    if (descriptor) {
      Object.defineProperty(globalThis, 'localStorage', descriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test('editor controls have independent radio groups and translated override labels', () => {
  for (const locale of ['en', 'ru', 'hi', 'zh']) {
    const html = render(
      { mode: 'system', skin: 'codex', overrides: { padding: 6 } },
      locale
    );
    assert.match(html, /data-action="appearance-padding"/);
    assert.match(html, /value="6" selected="">6 px/);
    assert.doesNotMatch(html, /settings\.(appearance|skin)\./);
  }
  const html = renderToStaticMarkup(
    React.createElement(AppearanceSettings, {
      id: 'editor-appearance',
      appearance: { mode: 'system', skin: 'iris' },
    })
  );
  assert.match(html, /name="editor-appearance-skin"/);
});

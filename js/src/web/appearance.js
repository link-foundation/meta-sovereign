import { getLocalStorage } from '../storage/local-storage.js';

// Appearance (issue #31 / PR #34): a theme mode and a skin, chosen in
// Settings and kept in localStorage.
//
//   mode: system (follow the OS), light, dark, or auto (light from 07:00
//         to 19:00 local time, dark otherwise);
//   skin: t3 by default. Independent overrides can change its palette,
//         typography and spacing. data-skin selects the effective palette
//         in app.css. data-preset retains the chosen geometry.

import { useEffect, useSyncExternalStore } from 'react';
import { THEME_MODES, SKINS } from '../configuration/ui-defaults.js';
import { currentUiDefaults, subscribeUiDefaults } from './ui-defaults.js';

import {
  applyOverrides,
  normalizeAppearanceOverrides,
} from './appearance-overrides.js';

export { normalizeAppearanceOverrides };
export { THEME_MODES, SKINS };
export const THEME_KEY = 'metaSovereignTheme';
export const SKIN_KEY = 'metaSovereignSkin';
export const OVERRIDES_KEY = 'metaSovereignAppearanceOverrides';
const DAY_FROM = 7;
const NIGHT_FROM = 19;

/** `light` or `dark` for a mode, the OS preference and the local hour. */
export const resolveTheme = (mode, { prefersDark = false, hour = 12 } = {}) => {
  if (mode === 'light' || mode === 'dark') {
    return mode;
  }
  if (mode === 'auto') {
    return hour >= DAY_FROM && hour < NIGHT_FROM ? 'light' : 'dark';
  }
  return prefersDark ? 'dark' : 'light';
};

const read = (key) => {
  try {
    return getLocalStorage()?.getItem(key) ?? null;
  } catch {
    // Storage can be disabled in restricted browser contexts.
    return null;
  }
};

const write = (key, value) => {
  try {
    getLocalStorage()?.setItem(key, value);
  } catch {
    // See read().
  }
};

/** The stored choice; unknown or missing values fall back to defaults. */
export const readAppearance = (get = read, defaults = currentUiDefaults()) => {
  const mode = get(THEME_KEY);
  const skin = get(SKIN_KEY);
  return {
    mode: THEME_MODES.includes(mode) ? mode : (defaults.theme ?? 'system'),
    skin: SKINS.includes(skin) ? skin : (defaults.skin ?? 't3'),
  };
};

let state = null;
const choices = new Map();
const listeners = new Set();
const choice = (key) => (choices.has(key) ? choices.get(key) : read(key));
export const readAppearanceOverrides = (get = read) => {
  try {
    return normalizeAppearanceOverrides(JSON.parse(get(OVERRIDES_KEY)));
  } catch {
    return {};
  }
};
const snapshot = () => ({
  ...readAppearance(choice),
  overrides: readAppearanceOverrides(choice),
});
const current = () => (state ??= snapshot());
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const update = (patch) => {
  for (const [key, value] of Object.entries(patch)) {
    const storageKey = {
      mode: THEME_KEY,
      skin: SKIN_KEY,
      overrides: OVERRIDES_KEY,
    }[key];
    choices.set(storageKey, value);
    write(storageKey, value);
  }
  state = snapshot();
  listeners.forEach((listener) => listener());
};

subscribeUiDefaults(() => {
  state = snapshot();
  listeners.forEach((listener) => listener());
});

export const resetAppearance = () => {
  for (const key of [THEME_KEY, SKIN_KEY, OVERRIDES_KEY]) {
    choices.set(key, null);
    try {
      getLocalStorage()?.removeItem(key);
    } catch {
      // In-memory choices remain reversible when storage is unavailable.
    }
  }
  state = snapshot();
  listeners.forEach((listener) => listener());
};

/** The chosen mode (system, light, dark, auto), outside a component. */
export const appearanceSnapshot = current;
export const currentMode = () => current().mode;

export const setThemeMode = (mode) =>
  THEME_MODES.includes(mode) && update({ mode });
export const setSkin = (skin) => SKINS.includes(skin) && update({ skin });

export const setAppearanceOverrides = (patch) => {
  const merged = {
    ...current().overrides,
    ...normalizeAppearanceOverrides(patch),
  };
  for (const [key, value] of Object.entries(patch ?? {})) {
    if (value === null) {
      delete merged[key];
    }
  }
  update({ overrides: JSON.stringify(merged) });
};

const prefersDark = () =>
  Boolean(globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches);

const environment = () => ({
  prefersDark: prefersDark(),
  hour: new Date().getHours(),
});

/** `{ mode, skin, theme, setMode, setSkin, toggle }` for any component. */
export const useAppearance = () => {
  const { mode, skin, overrides } = useSyncExternalStore(
    subscribe,
    current,
    current
  );
  const theme = resolveTheme(mode, environment());
  return {
    mode,
    skin,
    theme,
    overrides,
    setOverrides: setAppearanceOverrides,
    setMode: setThemeMode,
    setSkin,
    reset: resetAppearance,
    toggle: () => setThemeMode(theme === 'dark' ? 'light' : 'dark'),
  };
};

const apply = (mode, skin, overrides) => {
  const root = globalThis.document?.documentElement;
  if (!root) {
    return;
  }
  root.dataset.theme = resolveTheme(mode, environment());
  root.dataset.themeMode = mode;
  applyOverrides(root, skin, overrides);
};

/**
 * Keeps <html> in step with the choice: on change, when the OS switches
 * light/dark (system), and every minute (auto, for the hour).
 */
export const useApplyAppearance = () => {
  const { mode, skin, overrides } = useSyncExternalStore(
    subscribe,
    current,
    current
  );
  useEffect(() => {
    apply(mode, skin, overrides);
    const again = () => apply(mode, skin, overrides);
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', again);
    const timer =
      mode === 'auto' ? globalThis.setInterval(again, 60_000) : null;
    return () => {
      media?.removeEventListener?.('change', again);
      if (timer) {
        globalThis.clearInterval(timer);
      }
    };
  }, [mode, skin, overrides]);
};

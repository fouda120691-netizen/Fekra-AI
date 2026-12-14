/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * FORMA theme prototype: light (day) / dark (night), inspired by the
 * green fitness/diet reference UIs. Persisted locally; dark is default
 * (the app's original look, evolved to black + lime-green).
 */

import { useCallback, useEffect, useState } from 'react';

export type FormaTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'fekra_theme';
const THEME_EVENT = 'fekra:theme-change';

export function getTheme(): FormaTheme {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme: FormaTheme): void {
  try {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  } catch {
    // Non-browser environment; nothing to apply.
  }
}

export function setTheme(theme: FormaTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage unavailable — theme simply won't persist.
  }
  applyTheme(theme);
  try {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }));
  } catch {
    // Non-browser environment; nothing to notify.
  }
}

/** Call once at startup so the saved theme applies before first paint settles. */
export function initTheme(): void {
  applyTheme(getTheme());
}

/** Shared hook so every toggle stays in sync within the session. */
export function useTheme(): [FormaTheme, (theme: FormaTheme) => void, () => void] {
  const [theme, setThemeState] = useState<FormaTheme>(() => getTheme());

  useEffect(() => {
    applyTheme(theme);
    const sync = () => setThemeState(getTheme());
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [theme]);

  const update = useCallback((next: FormaTheme) => {
    setThemeState(next);
    setTheme(next);
  }, []);

  const toggle = useCallback(() => {
    update(getTheme() === 'dark' ? 'light' : 'dark');
  }, [update]);

  return [theme, update, toggle];
}

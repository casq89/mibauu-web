'use client';

import React from 'react';

export type Theme = 'light' | 'dark';

/** localStorage key; also read by the inline script in app/layout.tsx. */
export const THEME_STORAGE_KEY = 'theme';

/**
 * Runs in <head> before the first paint: the saved choice, or the system preference when
 * there is none. Keeps the page from flashing the wrong theme on load.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');var d=t?t==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;var r=document.documentElement;r.classList.toggle('dark',d);r.style.colorScheme=d?'dark':'light';}catch(e){}})();`;

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const getTheme = (): Theme =>
  document.documentElement.classList.contains('dark') ? 'dark' : 'light';

export const setTheme = (theme: Theme) => {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked (private mode): the choice only lasts for this page.
  }
  listeners.forEach((listener) => listener());
};

/** Current theme; the server render assumes light and updates right after hydration. */
export const useTheme = () => {
  const theme = React.useSyncExternalStore<Theme>(subscribe, getTheme, () => 'light');
  const toggleTheme = React.useCallback(() => setTheme(getTheme() === 'dark' ? 'light' : 'dark'), []);
  return { theme, toggleTheme };
};

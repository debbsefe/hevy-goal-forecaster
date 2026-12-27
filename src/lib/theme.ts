// Light, dark, or whatever the device uses. Kept in this browser.
export type Theme = 'system' | 'light' | 'dark';

const KEY = 'hevy-forecaster-theme';
const device = window.matchMedia('(prefers-color-scheme: dark)');

export function readTheme(): Theme {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
}

function apply() {
  const theme = readTheme();
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && device.matches));
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  apply();
}

/** Call once, before the first render. */
export function startTheme() {
  apply();
  device.addEventListener('change', apply);
}

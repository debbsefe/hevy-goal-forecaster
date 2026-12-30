// Light, dark, or whatever the device uses. Kept in this browser.
export type Theme = 'system' | 'light' | 'dark';

const KEY = 'hevy-forecaster-theme';
const device = window.matchMedia('(prefers-color-scheme: dark)');

function stored(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch { return 'system'; } // storage is blocked
}
let theme = stored();

export const readTheme = () => theme;

function apply() {
  document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && device.matches));
}

export function setTheme(next: Theme) {
  theme = next;
  apply();
  try { localStorage.setItem(KEY, next); } catch { /* storage is blocked: lasts until the page is reloaded */ }
}

/** Call once, before the first render. */
export function startTheme() {
  apply();
  device.addEventListener('change', apply);
}

import { useState } from 'react';

const MIN_KG = 20, MAX_KG = 400;

/** The body weight typed for an estimate, remembered in this browser per account once `remember` is called. */
export function useBodyweight(owner: string) {
  const key = `hevy-bodyweight-v1:${owner}`;
  const [text, setText] = useState(() => {
    try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
  });
  const value = Number(text);
  const kg = value >= MIN_KG && value <= MAX_KG ? value : null; // null too while it's half typed

  function remember() {
    if (kg) try { localStorage.setItem(key, String(kg)); } catch { /* asked again next time */ }
  }
  return { text, setText, kg, remember, min: MIN_KG, max: MAX_KG };
}

import { useEffect, useState } from 'react';
import { getBodyweight } from '../../../lib/api.ts';

const MIN_KG = 20, MAX_KG = 400;

/**
 * Body weight for an estimate: the latest one in Hevy, or else what the user types, remembered in
 * this browser per account once `remember` is called.
 */
export function useBodyweight(owner: string) {
  const key = `hevy-bodyweight-v1:${owner}`;
  const [text, setText] = useState(() => {
    try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
  });
  const [synced, setSynced] = useState<number | null | undefined>(undefined); // undefined while loading
  useEffect(() => {
    let current = true;
    const set = (kg: number | null) => { if (current) setSynced(kg); };
    getBodyweight().then(set, () => set(null)); // couldn't read it: ask
    return () => { current = false; };
  }, []);

  const value = Number(text);
  const typed = value >= MIN_KG && value <= MAX_KG ? value : null; // null too while it's half typed

  function remember() {
    if (typed && synced === null) try { localStorage.setItem(key, String(typed)); } catch { /* asked again next time */ }
  }
  return { text, setText, kg: synced === null ? typed : synced, synced: synced ?? null, remember, min: MIN_KG, max: MAX_KG };
}

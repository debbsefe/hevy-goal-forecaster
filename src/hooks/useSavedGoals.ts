import { useCallback, useEffect, useState } from 'react';
import { readSavedGoals, type SavedGoal } from '../lib/goals.ts';

const load = (key: string) => {
  try { return readSavedGoals(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return []; }
};

export type SavedGoals = ReturnType<typeof useSavedGoals>;

/** Goals saved in this browser, kept apart per account. */
export function useSavedGoals(owner: string) {
  const key = `hevy-goals-v1:${owner}`;
  const [goals, setGoals] = useState(() => load(key));

  // Always change what's stored now, so two changes in a row (or another tab's) don't undo each other.
  const change = useCallback((update: (goals: SavedGoal[]) => SavedGoal[]) => {
    const next = update(load(key));
    localStorage.setItem(key, JSON.stringify(next));
    setGoals(next);
  }, [key]);

  useEffect(() => {
    const onOtherTab = (e: StorageEvent) => { if (e.key === key) setGoals(load(key)); };
    window.addEventListener('storage', onOtherTab);
    return () => window.removeEventListener('storage', onOtherTab);
  }, [key]);

  /** Adds or updates goals by id, taking out `replacing` if given. */
  const put = useCallback((goal: SavedGoal | SavedGoal[], replacing?: string) => {
    const added = [goal].flat();
    const out = new Set([...added.map((g) => g.id), replacing]);
    change((all) => [...all.filter((g) => !out.has(g.id)), ...added]);
  }, [change]);
  const remove = useCallback((id: string) => change((all) => all.filter((g) => g.id !== id)), [change]);

  return { goals, put, remove };
}

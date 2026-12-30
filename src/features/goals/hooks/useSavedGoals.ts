import { useCallback, useEffect, useState } from 'react';
import { mergeImported, putGoals, readSavedGoals, restoreGoals, type SavedGoal } from '../model/goals.ts';

const load = (key: string) => {
  try { return readSavedGoals(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return []; }
};

export type SavedGoals = ReturnType<typeof useSavedGoals>;

/** Goals saved in this browser, kept apart per account. Changing them throws if the browser can't store the result. */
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

  /** Adds or updates a goal, taking out `replacing` if given. */
  const put = useCallback((goal: SavedGoal, replacing?: string) => change((all) => putGoals(all, [goal], replacing)), [change]);
  /** Changes part of a goal as it's stored now. Does nothing if it's gone. */
  const update = useCallback((id: string, edit: (goal: SavedGoal) => SavedGoal) =>
    change((all) => all.map((g) => (g.id === id ? edit(g) : g))), [change]);
  /** Undo: see restoreGoals. False if a newer goal is in the way. */
  const restore = useCallback((back: SavedGoal[], added?: string) => {
    let restored = false;
    change((all) => {
      const next = restoreGoals(all, back, added);
      restored = next !== null;
      return next ?? all;
    });
    return restored;
  }, [change]);
  /** Adds goals from a file; returns how many were taken. */
  const importGoals = useCallback((imported: SavedGoal[]) => {
    let count = 0;
    change((all) => {
      const merged = mergeImported(all, imported);
      count = merged.count;
      return merged.goals;
    });
    return count;
  }, [change]);
  const remove = useCallback((id: string) => change((all) => all.filter((g) => g.id !== id)), [change]);

  return { goals, put, update, restore, importGoals, remove };
}

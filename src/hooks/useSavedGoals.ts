import { useEffect, useState } from 'react';
import { goalKey, type SavedGoal } from '../lib/goals.ts';

const load = (key: string): SavedGoal[] => {
  try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; }
};

export type SavedGoals = ReturnType<typeof useSavedGoals>;

/** Goals saved in this browser, kept apart per account. One goal per exercise + measure (see goals.ts). */
export function useSavedGoals(owner: string) {
  const key = `hevy-goals-v1:${owner}`;
  const [goals, setGoals] = useState(() => load(key));
  useEffect(() => setGoals(load(key)), [key]);

  const persist = (next: SavedGoal[]) => {
    localStorage.setItem(key, JSON.stringify(next));
    setGoals(next);
  };

  const save = (goal: SavedGoal) => persist([...goals.filter((g) => goalKey(g) !== goalKey(goal)), goal]);
  const remove = (goal: SavedGoal) => persist(goals.filter((g) => goalKey(g) !== goalKey(goal)));

  return { goals, save, remove };
}

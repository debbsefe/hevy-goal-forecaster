import { useRef, useState } from 'react';
import type { ExerciseSummary } from '../../shared/api.ts';
import { forecast, type Forecast } from '../lib/forecast/index.ts';
import { getHistory, ApiError } from '../lib/api.ts';
import { findSaved, sameGoal, toSaved, type Goal, type SavedGoal } from '../lib/goals.ts';
import { FORECAST_ERRORS } from '../lib/copy.ts';
import type { SavedGoals } from './useSavedGoals.ts';

export interface Checked {
  goal: Goal | SavedGoal;
  result: Forecast;
  exercise: ExerciseSummary;
}

/**
 * Runs a goal against the user's history and keeps the latest result.
 * Only the most recent check may show its result, so a slow earlier request can't overwrite a newer one.
 */
export function useForecast({ exercises, saved, onReauth }: {
  exercises: ExerciseSummary[] | null;
  saved: SavedGoals;
  onReauth: (e: Error) => void;
}) {
  const [checked, setChecked] = useState<Checked | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const latest = useRef(0);

  async function check(goal: Goal) {
    setError('');
    const exercise = exercises?.find((e) => e.id === goal.exerciseId);
    if (!exercise) return setError('Pick an exercise first.');

    const id = ++latest.current;
    const stale = () => id !== latest.current;
    setLoading(true);
    try {
      const sets = await getHistory(goal.exerciseId);
      if (stale()) return;
      // The saved copy of this exact goal knows when tracking started and from what level.
      const full = findSaved(saved.goals, goal) ?? goal;
      const result = forecast(sets, full);
      if ('error' in result) {
        setChecked(null);
        setError(FORECAST_ERRORS[result.error]);
      } else {
        setChecked({ goal: full, result, exercise });
      }
    } catch (e) {
      if (stale()) return;
      if (e instanceof ApiError && e.reauth) {
        setChecked(null);
        onReauth(e);
      } else {
        setError(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (!stale()) setLoading(false);
    }
  }

  function save() {
    if (!checked) return;
    const { goal, result, exercise } = checked;
    const entry = toSaved(goal, { title: exercise.title, currentLevel: result.currentRaw });
    saved.save(entry);
    setChecked({ ...checked, goal: entry });
  }

  const isSaved = Boolean(checked && saved.goals.some((g) => sameGoal(g, checked.goal)));

  return { checked, error, loading, check, save, isSaved };
}

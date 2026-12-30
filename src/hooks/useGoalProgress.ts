import { useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { forecast } from '../lib/forecast/index.ts';
import { FORECAST_ERRORS, STORAGE_ERROR } from '../lib/copy.ts';
import { sameTracking, settleStart } from '../lib/goals.ts';
import type { GoalProgress } from '../lib/progress.ts';
import type { SavedGoals } from './useSavedGoals.ts';
import { useHistories } from './useHistories.ts';

/** Every saved goal with its forecast. What its history changes about a goal (reached, or no longer an estimate) is saved. */
export function useGoalProgress({ goals, update }: SavedGoals, onReauth: (e: Error) => void): GoalProgress[] {
  const histories = useHistories(goals.map((g) => g.exerciseId), onReauth);

  const progress = useMemo(() => goals.map((saved): GoalProgress => {
    const history = histories[saved.exerciseId];
    if (!history?.sets) return { goal: saved, result: null, error: history?.error ?? '', loading: !history };
    const goal = settleStart(saved, history.sets);
    const result = forecast(history.sets, goal);
    return 'error' in result
      ? { goal, result: null, error: FORECAST_ERRORS[result.error], loading: false }
      : { goal, result, error: '', loading: false };
  }), [goals, histories]);

  useEffect(() => {
    for (const [i, { goal, result }] of progress.entries()) {
      const saved = goals[i];
      const reachedOn = result?.reachedOn ?? goal.reachedOn;
      if (goal === saved && saved.reachedOn === reachedOn) continue;
      try {
        // Only if the goal is still the one this forecast was for: another tab may have changed it.
        update(goal.id, (stored) => (sameTracking(stored, saved) ? { ...goal, reachedOn, cover: stored.cover } : stored));
      } catch {
        toast(STORAGE_ERROR, { id: 'storage' }); // it still shows as reached, from the forecast
      }
    }
  }, [progress, goals, update]);

  return progress;
}

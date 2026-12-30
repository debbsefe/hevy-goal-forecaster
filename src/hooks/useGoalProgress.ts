import { useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { forecast } from '../lib/forecast/index.ts';
import { FORECAST_ERRORS, STORAGE_ERROR } from '../lib/copy.ts';
import { sameTracking } from '../lib/goals.ts';
import type { GoalProgress } from '../lib/progress.ts';
import type { SavedGoals } from './useSavedGoals.ts';
import { useHistories } from './useHistories.ts';

/** Every saved goal with its forecast. A goal found to be reached is saved as reached. */
export function useGoalProgress({ goals, update }: SavedGoals, onReauth: (e: Error) => void): GoalProgress[] {
  const histories = useHistories(goals.map((g) => g.exerciseId), onReauth);

  const progress = useMemo(() => goals.map((goal): GoalProgress => {
    const history = histories[goal.exerciseId];
    if (!history?.sets) return { goal, result: null, error: history?.error ?? '', loading: !history };
    const result = forecast(history.sets, goal);
    return 'error' in result
      ? { goal, result: null, error: FORECAST_ERRORS[result.error], loading: false }
      : { goal, result, error: '', loading: false };
  }), [goals, histories]);

  useEffect(() => {
    for (const { goal, result } of progress) {
      const reachedOn = result?.reachedOn;
      if (!reachedOn || goal.reachedOn) continue;
      try {
        // Only if the goal is still the one this forecast was for: another tab may have changed it.
        update(goal.id, (stored) => (sameTracking(stored, goal) ? { ...stored, reachedOn } : stored));
      } catch {
        toast(STORAGE_ERROR, { id: 'storage' }); // it still shows as reached, from the forecast
      }
    }
  }, [progress, update]);

  return progress;
}

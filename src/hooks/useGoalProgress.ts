import { useEffect, useMemo } from 'react';
import { forecast } from '../lib/forecast/index.ts';
import { FORECAST_ERRORS } from '../lib/copy.ts';
import type { GoalProgress } from '../lib/progress.ts';
import type { SavedGoals } from './useSavedGoals.ts';
import { useHistories } from './useHistories.ts';

/** Every saved goal with its forecast. A goal found to be reached is saved as reached. */
export function useGoalProgress({ goals, put }: SavedGoals, onReauth: (e: Error) => void): GoalProgress[] {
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
    for (const { goal, result } of progress) if (result?.reachedOn && !goal.reachedOn) put({ ...goal, reachedOn: result.reachedOn });
  }, [progress, put]);

  return progress;
}

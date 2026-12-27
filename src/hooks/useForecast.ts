import { useMemo } from 'react';
import { forecast, historyProblem, type GoalInput, type Metric } from '../lib/forecast/index.ts';
import { FORECAST_ERRORS } from '../lib/copy.ts';
import { useHistories } from './useHistories.ts';

/**
 * Forecasts a goal while it's being set. The forecast is plain code, so it updates at once when the
 * target or date changes; only a different exercise loads again. `goal` is null while it's still
 * being filled in; missing history is reported even then.
 */
export function useForecast(
  { exerciseId, metric }: { exerciseId: string; metric: Metric },
  goal: GoalInput | null,
  onReauth: (e: Error) => void,
) {
  const history = useHistories([exerciseId], onReauth)[exerciseId];
  const sets = history?.sets ?? null;
  const problem = useMemo(() => sets && historyProblem(sets, metric), [sets, metric]);
  const outcome = useMemo(() => (sets && goal ? forecast(sets, goal) : null), [sets, goal]);

  return {
    sets,
    result: outcome && !('error' in outcome) ? outcome : null,
    error: history?.error || (problem ? FORECAST_ERRORS[problem] : ''),
    loading: Boolean(exerciseId) && !history,
  };
}

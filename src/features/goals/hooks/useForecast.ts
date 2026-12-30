import { useMemo } from 'react';
import type { ExerciseSummary } from '../../../../shared/api.ts';
import type { Estimate, GoalInput, Metric } from '../../forecast/index.ts';
import { draftForecast, relatedIds, type DraftForecast } from '../model/draftForecast.ts';
import { useHistories } from './useHistories.ts';

/**
 * Forecasts a goal while it's being set: loads the histories it needs, draftForecast.ts does the rest.
 * That is plain code, so it updates at once when the target or date changes; only a different exercise
 * loads again. `goal` is null while it's still being filled in; missing history is reported even then.
 */
export function useForecast(
  { exerciseId, metric }: { exerciseId: string; metric: Metric },
  goal: GoalInput | null,
  { exercises, bodyweightKg, level, savedEstimate, onReauth }: {
    /** Null while loading. */
    exercises: ExerciseSummary[] | null;
    /** Undefined while loading, null if unknown. */
    bodyweightKg: number | null | undefined;
    /** The user's own number, if given. */
    level: number | null;
    savedEstimate?: Estimate;
    onReauth: (e: Error) => void;
  },
): DraftForecast {
  const history = useHistories([exerciseId], onReauth)[exerciseId];
  const ids = useMemo(() => relatedIds({ exerciseId, metric }, history, exercises), [exerciseId, metric, history, exercises]);
  const related = useHistories(ids, onReauth);

  return useMemo(
    () => draftForecast({ exerciseId, metric }, goal, { history, exercises, related, bodyweightKg, level, savedEstimate }),
    [exerciseId, metric, goal, history, exercises, related, bodyweightKg, level, savedEstimate],
  );
}

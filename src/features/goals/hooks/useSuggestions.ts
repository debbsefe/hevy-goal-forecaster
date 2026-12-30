import { useMemo } from 'react';
import type { ExerciseSummary } from '../../../../shared/api.ts';
import { suggestGoals, type SuggestedGoal } from '../model/suggestions.ts';
import { useHistories } from './useHistories.ts';

const CANDIDATES = 8; // most recently done exercises to consider

/** Goals to offer, from recent training. Null while loading; empty when there's nothing to go on. */
export function useSuggestions(exercises: ExerciseSummary[] | null, onReauth: (e: Error) => void): SuggestedGoal[] | null {
  const recent = useMemo(() => exercises?.filter((e) => e.lastDone).slice(0, CANDIDATES) ?? null, [exercises]);
  const histories = useHistories(recent?.map((e) => e.id) ?? [], onReauth);

  return useMemo(() => {
    if (!recent || recent.some((e) => !histories[e.id])) return null;
    // Suggestions are optional: an exercise that didn't load is just not suggested.
    return suggestGoals(recent.flatMap((exercise) => {
      const sets = histories[exercise.id].sets;
      return sets ? [{ exercise, sets }] : [];
    }));
  }, [recent, histories]);
}

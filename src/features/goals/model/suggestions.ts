// Goals to offer someone who has none yet, from the exercises they train most.
import type { ExerciseSummary, HistorySet } from '../../../../shared/api.ts';
import { sessionValues, suggestTarget, TREND_WEEKS, WEEK } from '../../forecast/index.ts';
import { defaultDeadline, type Goal } from './goals.ts';

export type SuggestedGoal = Goal & { title: string };

export function suggestGoals(
  histories: { exercise: ExerciseSummary; sets: HistorySet[] }[],
  { max = 3, now = Date.now() } = {},
): SuggestedGoal[] {
  const deadline = defaultDeadline(now);
  return histories
    .flatMap(({ exercise: { id, title, metric }, sets }) => {
      const suggestion = suggestTarget(sets, metric, deadline, { now });
      if (!suggestion) return [];
      const recentSessions = sessionValues(sets, metric).filter((s) => s.t > now - TREND_WEEKS * WEEK).length;
      return [{ goal: { exerciseId: id, metric, target: suggestion.target, deadline, title }, recentSessions }];
    })
    .sort((a, b) => b.recentSessions - a.recentSessions)
    .slice(0, max)
    .map((s) => s.goal);
}

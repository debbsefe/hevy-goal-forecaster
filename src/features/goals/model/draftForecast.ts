// What the goal dialog shows while a goal is being set: which level it goes by (the exercise's own
// history, a related exercise, or the estimate already saved), and what's missing if there is none.
import type { ExerciseSummary, HistorySet } from '../../../../shared/api.ts';
import { estimateFrom, forecast, historyProblem, relativesOf, type Estimate, type Forecast, type ForecastError, type GoalInput, type Metric } from '../../forecast/index.ts';
import { FORECAST_ERRORS } from '../../../lib/copy.ts';

/** One exercise's logged sets, or why they didn't load. */
export interface History { sets: HistorySet[] | null; error: string }

interface Subject { exerciseId: string; metric: Metric }

export interface DraftForecast {
  sets: HistorySet[] | null;
  problem: ForecastError | null;
  estimate: Estimate | null;
  /** The estimate depends on body weight; `needsBodyweight`: and there's none without it. */
  usesBodyweight: boolean;
  needsBodyweight: boolean;
  result: Forecast | null;
  error: string;
  loading: boolean;
}

/** The logged exercises to load for an estimate; none while the exercise's own history will do. */
export function relatedIds({ exerciseId, metric }: Subject, history: History | undefined, exercises: ExerciseSummary[] | null): string[] {
  if (!history?.sets || !historyProblem(history.sets, metric)) return [];
  const relatives = new Set(relativesOf(exerciseId, metric));
  return (exercises ?? []).filter((e) => e.lastDone && relatives.has(e.id)).map((e) => e.id);
}

export function draftForecast({ exerciseId, metric }: Subject, goal: GoalInput | null, { history, exercises, related, bodyweightKg, savedEstimate, now = Date.now() }: {
  /** Undefined while loading, as is each one in `related`. */
  history: History | undefined;
  /** Null while loading. */
  exercises: ExerciseSummary[] | null;
  related: Record<string, History | undefined>;
  /** Undefined while loading, null if unknown. */
  bodyweightKg: number | null | undefined;
  /** The one a saved goal for this exercise and measure rests on: used when none can be worked out. */
  savedEstimate?: Estimate;
  now?: number;
}): DraftForecast {
  const nothing = { sets: null, problem: null, estimate: null, usesBodyweight: false, needsBodyweight: false, result: null, error: '', loading: false };
  if (!history) return { ...nothing, loading: Boolean(exerciseId) };
  if (!history.sets) return { ...nothing, error: history.error };

  const { sets } = history;
  const run = (estimate?: Estimate) => {
    const r = goal && forecast(sets, { ...goal, estimate }, now);
    return r && !('error' in r) ? r : null;
  };
  const problem = historyProblem(sets, metric);
  if (!problem) return { ...nothing, sets, result: run() };

  const ids = relatedIds({ exerciseId, metric }, history, exercises);
  if (!exercises || ids.some((id) => !related[id])) return { ...nothing, sets, problem, loading: true };

  const logged = ids.flatMap((id) => (related[id]?.sets ? [{ id, sets: related[id].sets }] : []));
  const { estimate: worked, usesBodyweight } = estimateFrom(exerciseId, metric, logged, { bodyweightKg, now });
  if (usesBodyweight && bodyweightKg === undefined) return { ...nothing, sets, problem, loading: true };
  const estimate = worked ?? savedEstimate ?? null;
  if (estimate) return { ...nothing, sets, problem, estimate, usesBodyweight, result: run(estimate) };
  if (usesBodyweight && !bodyweightKg) return { ...nothing, sets, problem, usesBodyweight, needsBodyweight: true };
  const failed = ids.map((id) => related[id]?.error).find(Boolean);
  return { ...nothing, sets, problem, usesBodyweight, error: failed || FORECAST_ERRORS[problem] };
}

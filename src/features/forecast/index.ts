// The forecast, split by job:
//   forecast.ts  the forecast for one goal (verdict, rate, projection)
//   level.ts     current level and rate, from logged sets
//   history.ts   raw sets -> session bests -> weekly bests
//   trend.ts     trend line and the slowing gain curve
//   plan.ts      weekly checkpoints and tracking a saved goal
//   estimate/relations.ts  related exercises, and converting a level between them
//   estimate/estimate.ts   level and rate for an exercise never logged, from a related one
//   suggest.ts   a target worth aiming for, and goals that fit your pace better
//   metrics.ts   everything that differs per measure (reps, 1-rep max)
//   dates.ts     time units and local dates
//   types.ts     inputs and outputs
export * from './types.ts';
export { forecast, historyProblem, LONG_BREAK_DAYS, daysSince } from './forecast.ts';
export { levelFrom, project, type Level } from './level.ts';
export { currentLevel, sessionValues, weeklyBests } from './history.ts';
export { gainCurve, linearFit, TREND_WEEKS } from './trend.ts';
export { checkpoints, hasRoad, pathFor, tracking, valueAt, weekTarget } from './plan.ts';
export { alternatives, suggestTarget, type Alternatives, type TargetSuggestion } from './suggest.ts';
export { estimateFrom, estimateFromLevel, relativesOf } from './estimate/estimate.ts';
export { alikeByMuscle } from './estimate/muscles.ts';
export { METRICS, e1rm, shownLevel, type MetricRules } from './metrics.ts';
export { DAY, WEEK, localDate, deadlineEnd, weekEnd, weekStart } from './dates.ts';

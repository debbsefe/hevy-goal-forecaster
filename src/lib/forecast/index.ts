// The forecast, split by job:
//   forecast.ts  the forecast for one goal (verdict, rate, projection)
//   history.ts   raw sets -> session bests -> weekly bests
//   trend.ts     trend line and the slowing gain curve
//   plan.ts      weekly checkpoints and tracking a saved goal
//   suggest.ts   a target worth aiming for, and goals that fit your pace better
//   metrics.ts   everything that differs per measure (reps, 1-rep max)
//   dates.ts     time units and local dates
//   types.ts     inputs and outputs
export * from './types.ts';
export { forecast, historyProblem } from './forecast.ts';
export { sessionValues, weeklyBests } from './history.ts';
export { gainCurve, linearFit, TREND_WEEKS } from './trend.ts';
export { checkpoints, pathFor, tracking, valueAt, weekTarget } from './plan.ts';
export { alternatives, suggestTarget, type Alternatives, type TargetSuggestion } from './suggest.ts';
export { METRICS, e1rm, type MetricRules } from './metrics.ts';
export { DAY, WEEK, localDate, deadlineEnd, weekEnd, weekStart } from './dates.ts';

// The forecast, split by job:
//   forecast.ts  the forecast for one goal (verdict, rate, projection)
//   history.ts   raw sets -> session bests -> weekly bests
//   trend.ts     trend line and the slowing gain curve
//   plan.ts      weekly checkpoints and tracking a saved goal
//   metrics.ts   everything that differs per measure (reps, 1-rep max)
//   dates.ts     time units and local dates
//   types.ts     inputs and outputs
export * from './types.ts';
export { forecast } from './forecast.ts';
export { sessionValues, weeklyBests } from './history.ts';
export { gainCurve, linearFit, TREND_WEEKS } from './trend.ts';
export { checkpoints, tracking } from './plan.ts';
export { METRICS, e1rm, type MetricRules } from './metrics.ts';
export { DAY, WEEK, localDate, deadlineEnd } from './dates.ts';

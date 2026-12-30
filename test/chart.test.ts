import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HistorySet } from '../shared/api.ts';
import { DAY, forecast, localDate, WEEK, type Estimate } from '../src/features/forecast/index.ts';
import { chartLayout, sparkline } from '../src/features/goals/model/chart.ts';
import { changeMeasured, startGoal, type SavedGoal } from '../src/features/goals/model/goals.ts';
import { changedGoal, weekSummary } from '../src/features/goals/model/progress.ts';

const NOW = new Date(2026, 11, 24, 12).getTime();
const reps = (weeks: number): HistorySet[] => Array.from({ length: weeks }, (_, i) =>
  ({ date: new Date(NOW - (7 * i + 1) * DAY).toISOString(), reps: 30 - i, weight_kg: null, set_type: 'normal' }));
const goal = (over: { target?: number; deadline?: string; estimate?: Estimate } = {}) =>
  startGoal({ exerciseId: 'P', metric: 'reps', target: 40, deadline: localDate(NOW + 12 * WEEK), ...over },
    { title: 'Push Up', currentLevel: 25, estimate: over.estimate, now: NOW - 2 * WEEK });
function run(sets: HistorySet[], g: SavedGoal) {
  const f = forecast(sets, g, NOW);
  assert.ok(!('error' in f));
  return f;
}
const layout = (sets: HistorySet[], g: SavedGoal) => chartLayout(g, run(sets, g), { width: 720, nowLabel: 'Now: 30 reps', now: NOW });

test('the chart runs from the history to the deadline, with the goal above today', () => {
  const c = layout(reps(8), goal());
  assert.equal(c.sessions.length, 8);
  assert.ok(c.end && c.plan && c.end.x > c.now.x && c.goalY < c.now.y);
  assert.ok(!`${c.history} ${c.area} ${c.plan} ${c.end.forecast}`.includes('NaN'));
});

test('no forecast once the date has passed, and no plan for an estimate already over the goal', () => {
  const late = layout(reps(8), goal({ deadline: localDate(NOW - DAY) }));
  assert.deepEqual([late.end, late.plan], [null, null]);
  const over = layout([], goal({ target: 15, estimate: { from: 'Bench Press', level: 20, rate: 0.5 } }));
  assert.ok(over.end && over.plan === null);
});

test('the small line needs three sessions', () => {
  assert.equal(sparkline(run(reps(2), goal()), NOW), null);
  assert.equal(sparkline(run(reps(5), goal()), NOW)?.split(' ').length, 5);
});

test('the typed target is dropped for another exercise or measure', () => {
  const draft = { exerciseId: 'P', metric: 'reps' as const, target: '40', deadline: '2027-03-24' };
  assert.equal(changeMeasured(draft, { metric: 'reps' }).target, '40');
  assert.equal(changeMeasured(draft, { metric: 'e1rm' }).target, '');
  assert.deepEqual(changeMeasured(draft, { metric: 'reps', exerciseId: 'Q' }), { ...draft, exerciseId: 'Q', target: '' });
});

test('a suggested change keeps the goal’s id and starts from today’s level', () => {
  const g = goal();
  const item = { goal: g, result: run(reps(8), g), error: '', loading: false };
  const next = changedGoal({ item, to: { target: 35 } });
  assert.deepEqual([next.id, next.target, next.deadline, next.baseline], [g.id, 35, g.deadline, item.result.currentRaw]);
  assert.equal(weekSummary([item, item]).weeks, 2);
});

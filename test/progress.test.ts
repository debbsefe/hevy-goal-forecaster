import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HistorySet } from '../shared/api.ts';
import { DAY, forecast, localDate, WEEK } from '../src/features/forecast/index.ts';
import { startGoal, type SavedGoal } from '../src/features/goals/model/goals.ts';
import { activeGoals, lastWorkout, needsDecision, reachedGoals, type LoadedGoal, shareOfGoal } from '../src/features/goals/model/progress.ts';

const NOW = new Date(2026, 11, 24, 12).getTime();
const set = (daysAgo: number, reps: number): HistorySet =>
  ({ date: new Date(NOW - daysAgo * DAY).toISOString(), reps, weight_kg: null, set_type: 'normal' });
function item(id: string, sets: HistorySet[], extra: Partial<SavedGoal> & { target: number; startedWeeksAgo?: number }): LoadedGoal {
  const { startedWeeksAgo = 0, ...rest } = extra;
  const goal = { ...startGoal({ exerciseId: id, metric: 'reps', deadline: localDate(NOW + 8 * WEEK), target: extra.target },
    { title: id, currentLevel: 5, now: NOW - startedWeeksAgo * WEEK }), ...rest };
  const result = forecast(sets, goal, NOW);
  assert.ok(!('error' in result));
  return { goal, result, error: '', loading: false };
}
const rising = Array.from({ length: 8 }, (_, i) => set(1 + 7 * i, 16 - i));

test('active goals come soonest first; reached ones are kept apart, newest first', () => {
  const later = item('later', rising, { target: 30, deadline: '2027-06-01' });
  const soon = item('soon', rising, { target: 30, deadline: '2027-02-01' });
  const a = item('a', rising, { target: 10, reachedOn: '2026-11-01' });
  const b = item('b', rising, { target: 10, reachedOn: '2026-12-01' });
  assert.deepEqual(activeGoals([later, a, soon, b]).map((p) => p.goal.title), ['soon', 'later']);
  assert.deepEqual(reachedGoals([later, a, soon, b]).map((p) => p.goal.title), ['b', 'a']);
});

test('a stretch goal is left alone in its first week, then needs a decision', () => {
  assert.equal(item('new', rising, { target: 25 }).result.verdict, 'stretch');
  assert.equal(needsDecision(item('new', rising, { target: 25 })), false);
  assert.equal(needsDecision(item('old', rising, { target: 25, startedWeeksAgo: 2 })), true);
  assert.equal(needsDecision(item('fine', rising, { target: 18, startedWeeksAgo: 2 })), false);
});

test('the last workout lists the goals trained that day, once per exercise', () => {
  const last = lastWorkout([
    item('squat', rising, { target: 30 }), item('squat', rising, { target: 10, reachedOn: '2026-12-01' }),
    item('bench', [set(5, 8)], { target: 30 }),
  ]);
  assert.equal(last?.date, localDate(NOW - DAY));
  assert.deepEqual(last?.items.map((i) => i.goal.title), ['squat']);
  assert.equal(lastWorkout([]), null);
});

test('a goal\'s share is measured from where it started, not from zero', () => {
  const goal = { baseline: 120, target: 140 };
  assert.equal(shareOfGoal(goal, 125), 0.25);
  assert.equal(shareOfGoal(goal, 115), 0); // below the start
  assert.equal(shareOfGoal(goal, 150), 1);
  assert.equal(shareOfGoal({ baseline: 140, target: 140 }, 130), 0); // started at the target, then dropped
  assert.equal(shareOfGoal({ baseline: 100, target: 80 }, 70), 0); // started past it
});

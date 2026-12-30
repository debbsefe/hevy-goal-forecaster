import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HistorySet } from '../shared/api.ts';
import { alternatives, DAY, e1rm, forecast, localDate, METRICS, WEEK, weekEnd, weekStart, type Forecast, type GoalInput } from '../src/features/forecast/index.ts';

const NOW = new Date(2026, 11, 24, 12).getTime(); // a Thursday
const inWeeks = (n: number) => localDate(NOW + n * WEEK);
const set = (daysAgo: number, reps: number, kg: number | null = null): HistorySet =>
  ({ date: new Date(NOW - daysAgo * DAY).toISOString(), reps, weight_kg: kg, set_type: 'normal' });
function run(sets: HistorySet[], goal: GoalInput, now = NOW): Forecast {
  const f = forecast(sets, goal, now);
  assert.ok(!('error' in f), JSON.stringify(f));
  return f;
}
/** About 0.4 reps a week, 8 reps a week ago. */
const slow = Array.from({ length: 8 }, (_, i) => set(7 * (i + 1), Math.round(8 - i * 0.4)));

test('weeks run Monday to Sunday, local time', () => {
  assert.equal(localDate(weekStart(NOW)), '2026-12-21');
  assert.equal(localDate(weekEnd(NOW)), '2026-12-27');
  assert.equal(weekStart(weekEnd(NOW) + 1), weekStart(NOW, 1));
});

test('a saved goal keeps its weekly target when the level changes, so it can be met', () => {
  const goal: GoalInput = { metric: 'reps', target: 20, deadline: inWeeks(10), createdAt: NOW - 3 * WEEK, baseline: 8 };
  const before = run(slow, goal);
  assert.equal(before.thisWeek?.done, false);
  const after = run([...slow, set(0, before.thisWeek!.value)], goal);
  assert.equal(after.thisWeek?.value, before.thisWeek!.value);
  assert.equal(after.thisWeek?.done, true);
});

test('last week’s set does not tick off this week', () => {
  const goal: GoalInput = { metric: 'reps', target: 20, deadline: inWeeks(10), createdAt: NOW - 3 * WEEK, baseline: 8 };
  assert.equal(run([...slow, set(4, 15)], goal).thisWeek?.done, false); // Sunday
  assert.equal(run([...slow, set(3, 15)], goal).thisWeek?.done, true); // Monday
});

test('doing the planned weight always ticks off the target, however plates round', () => {
  for (let value = 20; value < 250; value += 0.7) {
    const plan = METRICS.e1rm.plan(value);
    assert.ok(plan.metric === 'e1rm');
    assert.ok(e1rm(plan.kgFor5, 5) >= METRICS.e1rm.doneAt(value) && e1rm(plan.kgFor3, 3) >= METRICS.e1rm.doneAt(value), `${value}`);
  }
});

test('the pace needed compares with your pace: at or above it means on track', () => {
  for (let target = 9; target <= 16; target++) {
    const f = run(slow, { metric: 'reps', target, deadline: inWeeks(12) });
    assert.equal(f.rate >= f.neededRate, f.verdict === 'on-track', `target ${target}`);
  }
});

test('the suggested changes put a goal back on track', () => {
  const goal: GoalInput = { metric: 'reps', target: 14, deadline: inWeeks(12) };
  const f = run(slow, goal);
  assert.notEqual(f.verdict, 'on-track');
  const { target, deadline } = alternatives(f);
  assert.ok(target && target < 14 && deadline && deadline > goal.deadline);
  assert.equal(run(slow, { ...goal, target }).verdict, 'on-track');
  assert.equal(run(slow, { ...goal, deadline }).verdict, 'on-track');
});

test('nothing to suggest when on track, or without any progress', () => {
  assert.deepEqual(alternatives(run(slow, { metric: 'reps', target: 9, deadline: inWeeks(12) })), { target: null, deadline: null });
  const flat = Array.from({ length: 8 }, (_, i) => set(7 * i, 8));
  assert.deepEqual(alternatives(run(flat, { metric: 'reps', target: 12, deadline: inWeeks(12) })), { target: null, deadline: null });
});

test('a goal stays reached after the level drops, but only counts sets since it was set', () => {
  const goal: GoalInput = { metric: 'reps', target: 10, deadline: inWeeks(4), createdAt: NOW - 8 * WEEK, baseline: 6 };
  const hit = run([set(100, 12), set(50, 6), set(30, 10), set(1, 7)], goal);
  assert.deepEqual([hit.verdict, hit.reachedOn, hit.thisWeek], ['achieved', localDate(NOW - 30 * DAY), null]);
  assert.equal(run([set(100, 12), set(50, 6), set(1, 7)], goal).reachedOn, null);
});

test('the last session is compared with the level before it', () => {
  const goal: GoalInput = { metric: 'reps', target: 20, deadline: inWeeks(4) };
  assert.equal(run([set(10, 8), set(1, 10)], goal).lastSession?.change, 2);
  assert.equal(run([set(1, 10)], goal).lastSession?.change, null);
});

test('a set logged this morning counts towards the trend already', () => {
  const morning = new Date(2026, 11, 24, 6).getTime();
  const f = run([...slow, set(0, 9)], { metric: 'reps', target: 20, deadline: inWeeks(4) }, morning);
  assert.equal(f.weekly.at(-1)?.value, 9);
});

test('a workout counts for the day it was where the user is, not the UTC day', () => {
  const zone = process.env.TZ;
  const done = (tz: string, workout: string, now: string) => {
    process.env.TZ = tz;
    const at = Date.parse(now);
    const goal: GoalInput = { metric: 'reps', target: 30, deadline: localDate(at + 10 * WEEK), createdAt: at - 3 * WEEK, baseline: 8 };
    return run([{ date: workout, reps: 20, weight_kg: null, set_type: 'normal' }], goal, at).thisWeek?.done;
  };
  try {
    // Sunday 17:00 in Los Angeles is already Monday in UTC; Monday 08:00 in Tokyo is still Sunday.
    assert.equal(done('America/Los_Angeles', '2026-12-21T01:00:00Z', '2026-12-22T20:00:00Z'), false);
    assert.equal(done('Asia/Tokyo', '2026-12-20T23:00:00Z', '2026-12-22T03:00:00Z'), true);
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forecast, sessionValues, type Forecast, type GoalInput, e1rm, gainCurve, localDate, deadlineEnd, WEEK } from '../src/features/forecast/index.ts';

const NOW = Date.parse('2026-12-19T12:00:00Z');
const day = (weeksAgo: number) => new Date(NOW - weeksAgo * WEEK).toISOString();
const deadline = (weeks: number) => new Date(NOW + weeks * WEEK).toISOString().slice(0, 10);

/** A forecast that must have worked (no error). */
function run(sets: Parameters<typeof forecast>[0], goal: GoalInput, now = NOW): Forecast {
  const f = forecast(sets, goal, now);
  assert.ok(!('error' in f), JSON.stringify(f));
  return f;
}
const set = (date: string, reps: number, set_type = 'normal') => ({ date, reps, weight_kg: null, set_type });

// 1 rep per week, 10 weeks: 10 -> 20 reps
const steady = Array.from({ length: 11 }, (_, i) => ({ date: day(10 - i), reps: 10 + i, weight_kg: null, set_type: 'normal' }));

test('ignores warmups and keeps best set per session', () => {
  const s = sessionValues([
    set(day(1), 30, 'warmup'),
    set(day(1), 12),
    set(day(1), 15, 'failure'),
  ], 'reps');
  assert.equal(s.length, 1);
  assert.equal(s[0].value, 15);
});

test('e1rm uses Epley and the weight itself for singles', () => {
  assert.equal(e1rm(100, 1), 100);
  assert.ok(Math.abs(e1rm(90, 3) - 99) < 1e-9);
});

test('steady progress: measures ~1 rep/week and reaches a near target', () => {
  const f = run(steady, { metric: 'reps', target: 24, deadline: deadline(6) }, NOW);
  assert.equal(f.current, 20);
  assert.ok(Math.abs(f.rate - 1) < 0.05, `rate ${f.rate}`);
  assert.equal(f.verdict, 'on-track');
  assert.equal(f.confidence, 'good');
});

test('far target in short time is unlikely, with a later realistic date', () => {
  const f = run(steady, { metric: 'reps', target: 50, deadline: deadline(6) }, NOW);
  assert.equal(f.verdict, 'unlikely');
  assert.ok(f.etaDate && f.etaDate > deadline(6));
});

test('already at target', () => {
  assert.equal(run(steady, { metric: 'reps', target: 18, deadline: deadline(4) }, NOW).verdict, 'achieved');
});

test('flat history is reported as stalled', () => {
  const flat = Array.from({ length: 8 }, (_, i) => set(day(7 - i), 20));
  const f = run(flat, { metric: 'reps', target: 25, deadline: deadline(8) }, NOW);
  assert.equal(f.verdict, 'stalled');
});

test('thin data falls back to a typical rate with low confidence', () => {
  const thin = [set(day(0.5), 20)];
  const f = run(thin, { metric: 'reps', target: 25, deadline: deadline(8) }, NOW);
  assert.equal(f.confidence, 'low');
  assert.ok(f.notes.length > 0);
});

test('checkpoints end exactly at the target on the deadline', () => {
  const f = run(steady, { metric: 'reps', target: 30, deadline: deadline(10) }, NOW);
  assert.equal(f.checkpoints.at(-1)?.value, 30);
  const vals = f.checkpoints.map((c) => c.value);
  assert.deepEqual(vals, [...vals].sort((a, b) => a - b)); // never goes down
});

test('tracking says behind when below the planned path', () => {
  const goal: GoalInput = { metric: 'reps', target: 40, deadline: deadline(6), createdAt: NOW - 4 * WEEK, baseline: 10 };
  assert.equal(run(steady, goal).tracking?.status, 'behind');
});

test('gain curve slows down', () => {
  assert.ok(gainCurve(52) < 52 * 0.75);
  assert.ok(gainCurve(4) > 4 * 0.85);
});

test('a deadline of today still counts (the whole day is left)', () => {
  const now = Date.now();
  const f = run(steady.map((s) => ({ ...s, date: new Date(Date.parse(s.date) - NOW + now).toISOString() })),
    { metric: 'reps', target: 25, deadline: localDate(now) }, now);
  assert.notEqual(f.verdict, 'missed');
});

test('localDate gives the local calendar date, deadlineEnd the end of that local day', () => {
  const t = new Date(2026, 0, 31, 23, 30).getTime(); // 23:30 local on 31 Jan
  assert.equal(localDate(t), '2026-01-31');
  assert.equal(deadlineEnd('2026-01-31'), new Date(2026, 0, 31, 23, 59, 59, 999).getTime());
});

test('strength goal on an exercise without weights explains why', () => {
  const f = forecast(steady, { metric: 'e1rm', target: 100, deadline: deadline(8) }, NOW);
  assert.deepEqual(f, { error: 'no-weighted-sets' });
  const warmupsOnly = [{ date: day(1), reps: 10, weight_kg: 40, set_type: 'warmup' }];
  assert.deepEqual(forecast(warmupsOnly, { metric: 'e1rm', target: 100, deadline: deadline(8) }, NOW), { error: 'no-sets' });
});

test('an exercise never logged says there is no history yet', () => {
  assert.deepEqual(forecast([], { metric: 'reps', target: 20, deadline: deadline(8) }, NOW), { error: 'no-history' });
});

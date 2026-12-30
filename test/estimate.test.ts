import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HistorySet } from '../shared/api.ts';
import { alternatives, DAY, estimateFrom, estimateFromLevel, forecast, localDate, relativesOf, suggestTarget, WEEK, type Estimate, type Forecast, type GoalInput } from '../src/features/forecast/index.ts';
import { chartHeadline, decisionText, estimateText, frequencyText, noteText, planShort } from '../src/lib/copy.ts';
import { applyProgress, isUnchanged, mergeImported, readSavedGoals, sameEstimate, settleStart, startGoal } from '../src/features/goals/model/goals.ts';
import { progressShare } from '../src/features/goals/model/progress.ts';
import { RELATIONS } from '../src/features/forecast/estimate/relations.ts';

const NOW = new Date(2026, 11, 24, 12).getTime();
const idOf = (title: string) => {
  const m = RELATIONS.families.flatMap((f) => f.members).find((x) => x.title === title);
  assert.ok(m, title);
  return m.id;
};
const BENCH = idOf('Bench Press (Barbell)'), INCLINE = idOf('Incline Bench Press (Barbell)'), DB_BENCH = idOf('Bench Press (Dumbbell)');
const PUSH_UP = idOf('Push Up'), DIAMOND = idOf('Diamond Push Up'), SQUAT = idOf('Squat (Barbell)');

/** One session a week, the latest a day ago; `value(0)` is the latest. */
const weekly = (weeks: number, value: (weeksAgo: number) => { reps: number; kg?: number }): HistorySet[] =>
  Array.from({ length: weeks }, (_, i) => {
    const { reps, kg = null } = value(i);
    return { date: new Date(NOW - (7 * i + 1) * DAY).toISOString(), reps, weight_kg: kg, set_type: 'normal' };
  });
const single = (kg: number) => ({ reps: 1, kg });
const bench = weekly(8, (i) => single(100 - i)); // 100 kg now, +1 kg a week
const near = (a: number, b: number, by = 0.01) => assert.ok(Math.abs(a - b) < by, `${a} is not ${b}`);

test('level and weekly progress are converted by the same factor between weights', () => {
  const { estimate, usesBodyweight } = estimateFrom(INCLINE, 'e1rm', [{ id: BENCH, sets: bench }], { now: NOW });
  assert.ok(estimate);
  assert.equal(estimate.from, 'Bench Press (Barbell)');
  near(estimate.level, 80);
  near(estimate.rate, 0.8);
  assert.equal(usesBodyweight, false);
});

test('going from weight to reps waits for body weight', () => {
  const logged = [{ id: BENCH, sets: bench }];
  assert.deepEqual(estimateFrom(PUSH_UP, 'reps', logged, { now: NOW }), { estimate: null, usesBodyweight: true });
  const light = estimateFrom(PUSH_UP, 'reps', logged, { now: NOW, bodyweightKg: 70 });
  const heavy = estimateFrom(PUSH_UP, 'reps', logged, { now: NOW, bodyweightKg: 100 });
  assert.ok(light.usesBodyweight && light.estimate && heavy.estimate);
  assert.ok(light.estimate.level > heavy.estimate.level && heavy.estimate.level > 1);
  assert.ok(light.estimate.rate > 0);
});

test('the most alike exercise with the most recent data is used', () => {
  const few = bench.slice(0, 1);
  const from = (logged: Parameters<typeof estimateFrom>[2]) => estimateFrom(INCLINE, 'e1rm', logged, { now: NOW }).estimate?.from;
  const dumbbell = weekly(8, (i) => single(38 - i * 0.3));
  assert.equal(from([{ id: DB_BENCH, sets: few }, { id: BENCH, sets: bench }]), 'Bench Press (Barbell)');
  assert.equal(from([{ id: BENCH, sets: few }, { id: DB_BENCH, sets: dumbbell }]), 'Bench Press (Dumbbell)');
});

test('no estimate from unrelated or empty histories, or in a measure the table does not cover', () => {
  const none = { estimate: null, usesBodyweight: false };
  assert.deepEqual(estimateFrom(INCLINE, 'e1rm', [{ id: SQUAT, sets: bench }], { now: NOW }), none);
  assert.deepEqual(estimateFrom(INCLINE, 'e1rm', [{ id: BENCH, sets: [] }], { now: NOW }), none);
  assert.deepEqual(estimateFrom(INCLINE, 'reps', [{ id: BENCH, sets: bench }], { now: NOW }), none);
  assert.deepEqual(estimateFrom('custom', 'e1rm', [{ id: BENCH, sets: bench }], { now: NOW }), none);
  assert.deepEqual(relativesOf('custom', 'e1rm'), []);
  assert.ok(relativesOf(INCLINE, 'e1rm').includes(BENCH) && !relativesOf(INCLINE, 'e1rm').includes(INCLINE));
});

test('someone short of the first rep can still set a goal, and sees no negative numbers', () => {
  const pulldown = weekly(8, (i) => single(50 - i)); // 50 kg, +1 a week; a pull-up at 70 kg takes about 58
  const { estimate: e } = estimateFrom(idOf('Pull Up'), 'reps', [{ id: idOf('Lat Pulldown (Cable)'), sets: pulldown }], { now: NOW, bodyweightKg: 70 });
  assert.ok(e && e.level < 0 && e.rate > 0);
  const deadline = localDate(NOW + 26 * WEEK);
  const suggested = suggestTarget([], 'reps', deadline, { now: NOW, estimate: e })!;
  assert.ok(suggested.current === 0 && suggested.target >= 1);
  const saved = startGoal({ exerciseId: 'P', metric: 'reps', target: suggested.target, deadline }, { title: 'Pull Up', currentLevel: e.level, estimate: e, now: NOW - WEEK });
  const f = run([], saved);
  assert.deepEqual([f.verdict, f.current, f.thisWeek?.value], ['on-track', 0, 0]);
  assert.ok(f.checkpoints.every((c) => c.value >= 0) && f.checkpoints.at(-1)!.value === suggested.target && f.tracking!.expected >= 0);
  assert.equal(planShort(f.thisWeek!.plan), 'Build-up sets');
  assert.match(estimateText(e, 'reps'), /not at your first rep yet/);
  const soon = run([], { ...saved, target: 5, deadline: localDate(NOW + 2 * WEEK) });
  assert.equal(alternatives(soon).target, null); // not "lower it to 0 reps"
});

test('being stuck on the related exercise gives a typical pace, not a stalled goal', () => {
  const { estimate } = estimateFrom(DIAMOND, 'reps', [{ id: PUSH_UP, sets: weekly(8, () => ({ reps: 30 })) }], { now: NOW });
  assert.ok(estimate && estimate.rate > 0);
});

const estimate: Estimate = { from: 'Bench Press (Barbell)', level: 20, rate: 0.5 };
const goal: GoalInput = { metric: 'reps', target: 24, deadline: localDate(NOW + 12 * WEEK), estimate };
function run(sets: HistorySet[], g: GoalInput): Forecast {
  const f = forecast(sets, g, NOW);
  assert.ok(!('error' in f));
  return f;
}

test('an estimated forecast is low confidence and says where it came from', () => {
  const f = run([], goal);
  assert.deepEqual([f.current, f.verdict, f.confidence, f.lastSession, f.estimate], [20, 'on-track', 'low', null, estimate]);
  assert.deepEqual(f.notes, [{ kind: 'estimated', from: 'Bench Press (Barbell)', problem: 'no-history' }]);
  assert.ok(f.thisWeek && !f.thisWeek.done);
  assert.deepEqual(suggestTarget([], 'reps', goal.deadline, { now: NOW, estimate }), { current: 20, target: 24 });
});

test('an estimate at or over the target does not count as reached', () => {
  const f = run([], { ...goal, target: 15, createdAt: NOW - WEEK, baseline: 20 });
  assert.deepEqual([f.verdict, f.reachedOn], ['on-track', null]);
});

test('real history always wins over the estimate', () => {
  const f = run(weekly(1, () => ({ reps: 12 })), goal);
  assert.deepEqual([f.current, f.estimate], [12, null]);
});

test('the first logged set restarts an estimated goal from the real level', () => {
  const set = NOW - 10 * DAY;
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: set });
  assert.equal(settleStart(saved, [], NOW), saved);
  const settled = settleStart(saved, weekly(1, () => ({ reps: 12 })), NOW);
  assert.deepEqual([settled.id, settled.baseline, settled.estimate, localDate(settled.createdAt)], [saved.id, 12, undefined, localDate(NOW - DAY)]);
  assert.equal(settleStart(settled, weekly(3, () => ({ reps: 14 })), NOW), settled); // only once
});

test('sessions from before the goal only correct its level', () => {
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW });
  const old = [...weekly(1, () => ({ reps: 18 })), { date: new Date(NOW - 700 * DAY).toISOString(), reps: 8, weight_kg: null, set_type: 'normal' as const }];
  const settled = settleStart(saved, old, NOW);
  assert.deepEqual([settled.baseline, settled.createdAt, settled.planFrom, settled.estimate], [18, NOW, undefined, undefined]);
});

test('a first set that meets the week’s target ticks it off, and the targets rise from the next week', () => {
  const saved = startGoal({ ...goal, target: 60, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW - 2 * DAY });
  const asked = run([], saved).thisWeek!;
  const sets = weekly(1, () => ({ reps: asked.value }));
  const settled = settleStart(saved, sets, NOW);
  assert.deepEqual(readSavedGoals(JSON.parse(JSON.stringify([settled]))), [settled]);
  const week = run(sets, settled).thisWeek!;
  assert.deepEqual([week.value, week.done], [asked.value, true]);
  const next = forecast(sets, settled, NOW + WEEK);
  assert.ok(!('error' in next) && next.thisWeek!.value > asked.value && !next.thisWeek!.done);
});

test('a first set in the week of the deadline still counts as that week’s work', () => {
  const saved = startGoal({ ...goal, target: 40, deadline: localDate(NOW + DAY), exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW - 2 * DAY });
  const sets = weekly(1, () => ({ reps: 12 }));
  const f = run(sets, settleStart(saved, sets, NOW));
  assert.deepEqual([f.thisWeek!.value, f.thisWeek!.done, f.checkpoints.at(-1)!.value], [12, true, 40]);
});

test('saving a goal unchanged keeps it, also when its first set came in meanwhile', () => {
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW - 2 * DAY });
  const settled = settleStart(saved, weekly(1, () => ({ reps: 12 })), NOW);
  assert.ok(isUnchanged(settled, saved, null) && isUnchanged(saved, saved, null) && isUnchanged(saved, saved, estimate));
  assert.ok(!isUnchanged(saved, saved, { ...estimate, level: 18 })); // body weight corrected
  assert.ok(!isUnchanged(settled, { ...saved, target: 30 }, null));
});

test('a goal another tab has settled is not settled again', () => {
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW });
  const today = (reps: number) => settleStart(saved, [{ date: new Date(NOW).toISOString(), reps, weight_kg: null, set_type: 'normal' }], NOW);
  const theirs = { ...today(45), reachedOn: localDate(NOW) };
  assert.equal(applyProgress(theirs, saved, today(12)), theirs);
  assert.equal(applyProgress({ ...saved, cover: 'bench' }, saved, today(12)).cover, 'bench');
  assert.equal(applyProgress(saved, saved, today(12)).baseline, 12);
  assert.equal(applyProgress({ ...today(12), reachedOn: '2026-12-24' }, today(12), today(12)).reachedOn, '2026-12-24');
});

test('a passed date with only an estimate is not called a shortfall, unless the estimate is below the goal', () => {
  const late = (target: number) => { const g = { ...goal, target, deadline: localDate(NOW - DAY) }; return [chartHeadline(g, run([], g)), decisionText(g, run([], g))].join(' '); };
  assert.match(late(15), /without a logged set.*no logged set/);
  assert.doesNotMatch(late(15), /short/);
  assert.match(late(25), /5\u00a0reps short/);
});

test('an older export does not bring back the estimate', () => {
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW - 10 * DAY });
  const reached = { ...settleStart(saved, weekly(1, () => ({ reps: 25 })), NOW), reachedOn: localDate(NOW - DAY) };
  assert.deepEqual(mergeImported([reached], [saved]).goals, [reached]);
});

test('an estimate over the target shows no progress and no plan', () => {
  const saved = startGoal({ ...goal, target: 15, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW - WEEK });
  const f = run([], saved);
  assert.deepEqual([progressShare(saved, f), f.thisWeek, f.tracking], [0, null, null]);
});

test('a history without usable sets is not called unlogged', () => {
  const f = run(weekly(2, () => ({ reps: 15, kg: 40 })), { ...goal, metric: 'e1rm', target: 80, estimate: { ...estimate, level: 60 } });
  assert.equal(f.problem, 'no-weighted-sets');
  assert.doesNotMatch(noteText(f.notes[0]) + frequencyText(f), /haven’t logged|Not yet/);
});

test('an estimate from an exercise not done lately says so', () => {
  const old = bench.map((s) => ({ ...s, date: new Date(Date.parse(s.date) - 400 * DAY).toISOString() }));
  const { estimate: e } = estimateFrom(INCLINE, 'e1rm', [{ id: BENCH, sets: old }], { now: NOW });
  assert.equal(e?.lastDone, localDate(NOW - 401 * DAY));
  const f = run([], { ...goal, metric: 'e1rm', target: 100, estimate: e! });
  assert.deepEqual(f.notes[1], { kind: 'long-break', days: 401, exercise: 'Bench Press (Barbell)' });
  assert.equal(run([], { ...goal, estimate: { ...estimate, lastDone: localDate(NOW - DAY) } }).notes.length, 1);
});

test('estimated reps are capped', () => {
  const { estimate: e } = estimateFrom(PUSH_UP, 'reps', [{ id: BENCH, sets: weekly(8, (i) => single(140 - i)) }], { now: NOW, bodyweightKg: 60 });
  assert.ok(e && e.level === 50 && e.rate > 0 && e.rate <= 2);
});

test('a different body weight makes a different estimate', () => {
  const at = (bodyweightKg: number) => estimateFrom(PUSH_UP, 'reps', [{ id: BENCH, sets: bench }], { now: NOW, bodyweightKg }).estimate;
  assert.ok(sameEstimate(at(80), at(80)) && !sameEstimate(at(80), at(90)) && !sameEstimate(at(80), null));
});

test('an estimate survives saving; a broken one is dropped', () => {
  const saved = startGoal({ ...goal, exerciseId: PUSH_UP }, { title: 'Push Up', currentLevel: 20, estimate, now: NOW });
  assert.deepEqual(readSavedGoals(JSON.parse(JSON.stringify([saved]))), [saved]);
  assert.equal(readSavedGoals([{ ...saved, estimate: { from: 'x', level: 'a lot', rate: 1 } }])[0].estimate, undefined);
});

test('a pace borrowed for reps is the same gain in strength, not the same share of the reps', () => {
  const pullUps = [{ title: 'Pull Up', sets: weekly(6, (i) => ({ reps: 8 - i })) }]; // +1 a week
  const at = (level: number) => estimateFromLevel(level, 'reps', pullUps, { now: NOW }).rate;
  near(at(8), 1);
  near(at(40), 70 / 38); // not 5 a week
  near(at(0), 30 / 38); // someone without a rep yet gets a pace too
});

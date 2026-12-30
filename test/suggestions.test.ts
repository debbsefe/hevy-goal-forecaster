import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExerciseSummary, HistorySet } from '../shared/api.ts';
import { DAY, forecast, suggestTarget, WEEK } from '../src/features/forecast/index.ts';
import { defaultDeadline, fromDraft } from '../src/features/goals/model/goals.ts';
import { suggestGoals } from '../src/features/goals/model/suggestions.ts';

const NOW = new Date(2026, 11, 22, 12).getTime();
const deadline = defaultDeadline(NOW);
/** One set of `reps(weeksAgo)` a week for `weeks` weeks. */
const weekly = (weeks: number, reps: (ago: number) => number): HistorySet[] =>
  Array.from({ length: weeks }, (_, ago) => ({
    date: new Date(NOW - ago * WEEK - DAY).toISOString(), reps: reps(ago), weight_kg: null, set_type: 'normal',
  }));
const exercise = (id: string): ExerciseSummary =>
  ({ id, title: id, metric: 'reps', primaryMuscle: null, secondaryMuscles: [], equipment: null, custom: false, lastDone: null });

test('a suggested target is above the current level and on track', () => {
  const sets = weekly(8, (ago) => 30 - ago);
  const s = suggestTarget(sets, 'reps', deadline, { now: NOW })!;
  assert.equal(s.current, 30);
  assert.ok(s.target > 30);
  const r = forecast(sets, { metric: 'reps', target: s.target, deadline }, NOW);
  assert.ok(!('error' in r) && r.verdict === 'on-track');
});

test('without progress it suggests the next step; without history, nothing', () => {
  assert.deepEqual(suggestTarget(weekly(8, () => 20), 'reps', deadline, { now: NOW }), { current: 20, target: 21 });
  assert.equal(suggestTarget([], 'reps', deadline, { now: NOW }), null);
});

test('first goals come from the most trained exercises, skipping ones without usable sets', () => {
  const goals = suggestGoals([
    { exercise: exercise('rare'), sets: weekly(1, () => 10) },
    { exercise: exercise('empty'), sets: [] },
    { exercise: exercise('often'), sets: weekly(8, () => 10) },
  ], { now: NOW });
  assert.deepEqual(goals.map((g) => g.exerciseId), ['often', 'rare']);
});

test('a draft is only a goal once complete and not in the past', () => {
  const draft = { exerciseId: 'PU', metric: 'reps', target: '50', deadline } as const;
  assert.equal(fromDraft(draft, NOW)?.target, 50);
  assert.equal(fromDraft({ ...draft, target: '' }, NOW), null);
  assert.equal(fromDraft({ ...draft, exerciseId: '' }, NOW), null);
  assert.equal(fromDraft({ ...draft, deadline: '2026-12-21' }, NOW), null);
});

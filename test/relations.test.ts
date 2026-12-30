import { test } from 'node:test';
import assert from 'node:assert/strict';
import library from '../data/exercise-library.json' with { type: 'json' };
import { RELATIONS, convertLevel, type FamilyMember } from '../src/features/forecast/estimate/relations.ts';

const byId = new Map(library.map((e) => [e.id, e]));
const members = RELATIONS.families.flatMap((f) => f.members);
const member = (title: string): FamilyMember => {
  const m = members.find((x) => x.title === title);
  assert.ok(m, `no member titled ${title}`);
  return m;
};

test('every member is a Hevy library exercise, with its current title', () => {
  for (const m of members) {
    const ex = byId.get(m.id);
    assert.ok(ex, `${m.id} (${m.title}) is not in the library`);
    assert.equal(m.title, ex.title, `${m.id} title`);
  }
});

test('weight exercises have a ratio, rep exercises a body-weight share', () => {
  for (const m of members) {
    const metric = byId.get(m.id)!.metric;
    if (metric === 'e1rm') assert.ok('ratio' in m && !('bodyweight' in m), `${m.title} needs ratio`);
    else assert.ok('bodyweight' in m && !('ratio' in m), `${m.title} needs bodyweight`);
  }
});

test('numbers are in range', () => {
  for (const m of members) {
    assert.ok(m.fit > 0 && m.fit <= 1, `${m.title} fit ${m.fit}`);
    const level = 'ratio' in m ? m.ratio : m.bodyweight;
    assert.ok(level > 0 && level <= 3, `${m.title} level ${level}`);
  }
});

test('each exercise is in one family; each family has a main lift and a relative', () => {
  const seen = new Set<string>();
  for (const f of RELATIONS.families) {
    assert.ok(f.members.length >= 2, `${f.id} has one member`);
    assert.ok(f.members.some((m) => m.fit === 1), `${f.id} has no main lift`);
    for (const m of f.members) {
      assert.ok(!seen.has(m.id), `${m.title} is in two families`);
      seen.add(m.id);
    }
  }
});

// Spot checks for a typical lifter: does the table say sensible things for common pairs?
const between = (value: number, low: number, high: number) => value >= low && value <= high;
const check = (from: string, to: string, level: number, bodyweightKg: number | undefined, low: number, high: number) => {
  const out = convertLevel(member(from), member(to), level, bodyweightKg);
  assert.ok(out !== null && between(out, low, high), `${level} ${from} → ${out?.toFixed(1)} ${to}, expected ${low}–${high}`);
};

test('spot checks: common pairs give plausible estimates', () => {
  check('Bench Press (Barbell)', 'Push Up', 80, 80, 20, 35);
  check('Bench Press (Barbell)', 'Bench Press (Dumbbell)', 100, undefined, 32, 42);
  check('Bench Press (Barbell)', 'Incline Bench Press (Barbell)', 100, undefined, 75, 90);
  check('Bench Press (Barbell)', 'Triceps Dip', 100, 80, 10, 25);
  check('Lat Pulldown (Cable)', 'Pull Up', 80, 80, 5, 12);
  check('Pull Up', 'Chin Up', 10, undefined, 10, 14);
  check('Overhead Press (Barbell)', 'Pike Pushup', 55, 80, 10, 25);
  check('Squat (Barbell)', 'Front Squat', 140, undefined, 105, 125);
  check('Deadlift (Barbell)', 'Romanian Deadlift (Barbell)', 180, undefined, 120, 145);
  check('Crunch', 'Sit Up', 50, undefined, 30, 45);
});

test('weight to reps needs body weight; reps to reps does not', () => {
  assert.equal(convertLevel(member('Bench Press (Barbell)'), member('Push Up'), 80), null);
  assert.notEqual(convertLevel(member('Push Up'), member('Diamond Push Up'), 20), null);
});

test('a conversion and its reverse round-trip', () => {
  const there = convertLevel(member('Bench Press (Barbell)'), member('Push Up'), 90, 75)!;
  const back = convertLevel(member('Push Up'), member('Bench Press (Barbell)'), there, 75)!;
  assert.ok(Math.abs(back - 90) < 1e-9);
});

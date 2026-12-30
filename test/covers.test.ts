import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultCover, isCover } from '../src/features/covers/model/covers.ts';
import { readSavedGoals } from '../src/features/goals/model/goals.ts';

test('a goal gets a picture that suits its exercise', () => {
  assert.equal(defaultCover('Bench Press (Barbell)'), 'bench');
  assert.equal(defaultCover('Bench Press (Dumbbell)'), 'dumbbells');
  assert.equal(defaultCover('Squat (Barbell)'), 'rack');
  assert.equal(defaultCover('Pull Up'), 'rings');
  assert.equal(defaultCover('Push Up'), 'kettlebell');
  assert.equal(defaultCover('Something custom'), 'plates');
});

test('only our pictures and embedded photos are accepted, never links', () => {
  assert.ok(isCover('rack'));
  assert.ok(isCover('data:image/jpeg;base64,/9j/4AAQ=='));
  for (const bad of ['https://example.com/a.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', 'other', 5, null]) assert.ok(!isCover(bad));
  const goal = { id: 'a', exerciseId: 'T1', metric: 'reps', target: 5, deadline: '2027-01-01', title: 'X', createdAt: 1, baseline: 1 };
  assert.deepEqual(readSavedGoals([{ ...goal, cover: 'rack' }, { ...goal, cover: 'https://example.com/a.jpg' }]), [{ ...goal, cover: 'rack' }, goal]);
});

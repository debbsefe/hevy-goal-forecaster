/**
 * Writes data/exercise-library.json: Hevy's own exercise templates, without anything personal.
 *
 *   node --import tsx scripts/snapshot-library.ts path/to/exercises.json
 *
 * The input is /api/exercises saved from a signed-in browser. Custom exercises, history-only
 * entries and last-done dates are dropped, so the snapshot is the same for every account.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { ExerciseSummary } from '../shared/api.ts';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node --import tsx scripts/snapshot-library.ts path/to/exercises.json');
  process.exit(1);
}

const exercises = JSON.parse(readFileSync(input, 'utf8')) as ExerciseSummary[];
const library = exercises
  .filter((e) => !e.custom && e.primaryMuscle) // history-only entries have no muscle
  .map(({ id, title, metric, primaryMuscle, equipment }) => ({ id, title, metric, primaryMuscle, equipment }))
  .sort((a, b) => a.title.localeCompare(b.title));

const out = new URL('../data/exercise-library.json', import.meta.url);
writeFileSync(out, '[\n' + library.map((e) => '  ' + JSON.stringify(e)).join(',\n') + '\n]\n');
console.log(`Wrote ${library.length} exercises to data/exercise-library.json`);

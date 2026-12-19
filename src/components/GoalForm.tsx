import type { ExerciseSummary } from '../../shared/api.ts';
import { localDate, type Metric } from '../lib/forecast.ts';
import type { Draft } from '../lib/goals.ts';

export default function GoalForm({ exercises, value, onChange, onSubmit, loading }: {
  exercises: ExerciseSummary[] | null;
  value: Draft;
  onChange: (d: Draft) => void;
  onSubmit: () => void;
  loading: boolean;
}) {
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  const today = localDate();

  function pickExercise(id: string) {
    const ex = exercises?.find((e) => e.id === id);
    set({ exerciseId: id, ...(ex && { metric: ex.hasWeight ? 'e1rm' : 'reps' }) });
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <label>Exercise
        <select required value={value.exerciseId} onChange={(e) => pickExercise(e.target.value)} disabled={!exercises}>
          {!exercises && <option value="">Loading your exercises…</option>}
          {exercises?.length === 0 && <option value="">No exercises found in your recent workouts</option>}
          {exercises && exercises.length > 0 && <option value="">Pick an exercise</option>}
          {exercises?.map((e) => <option key={e.id} value={e.id}>{e.title} · {e.sessions} sessions</option>)}
        </select>
      </label>
      <label>Measure
        <select value={value.metric} onChange={(e) => set({ metric: e.target.value as Metric })}>
          <option value="reps">Most reps in one set</option>
          <option value="e1rm">Strength: estimated 1-rep max (kg)</option>
        </select>
      </label>
      <div className="row">
        <label>Target
          <input type="number" min="1" step="any" required placeholder="e.g. 50"
            value={value.target} onChange={(e) => set({ target: e.target.value })} />
        </label>
        <label>By
          <input type="date" required min={today} value={value.deadline} onChange={(e) => set({ deadline: e.target.value })} />
        </label>
      </div>
      <button type="submit" disabled={loading}>{loading ? 'Checking…' : 'Check my goal'}</button>
    </form>
  );
}

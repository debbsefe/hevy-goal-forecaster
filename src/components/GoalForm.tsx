import type { ExerciseSummary } from '../../shared/api.ts';
import { localDate, type Metric } from '../lib/forecast/index.ts';
import ExercisePicker from './ExercisePicker.tsx';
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


  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className="field">
        <span className="field-label">Exercise</span>
        <ExercisePicker exercises={exercises} value={value.exerciseId}
          onPick={(e) => set({ exerciseId: e.id, metric: e.metric })} />
      </div>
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

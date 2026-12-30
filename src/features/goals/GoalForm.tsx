import type { ReactNode } from 'react';
import type { ExerciseSummary } from '../../../shared/api.ts';
import { localDate, METRICS, type Metric } from '../forecast/index.ts';
import type { Draft } from './goals.ts';
import ExercisePicker from './ExercisePicker.tsx';
import { Input } from '../../components/ui/input.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../components/ui/toggle-group.tsx';

const LABEL = 'grid gap-2 text-sm font-medium';

/** The goal's fields. `children` (hint, verdict, buttons) sit inside the form, below them. */
export default function GoalForm({ exercises, value, onChange, onSubmit, children }: {
  exercises: ExerciseSummary[] | null;
  value: Draft;
  onChange: (d: Draft) => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const set = (patch: Partial<Draft>) => onChange({ ...value, ...patch });
  // A target only makes sense for the exercise and measure it was typed for.
  const setMeasured = (patch: Pick<Draft, 'metric'> & Partial<Draft>) => {
    const same = (patch.exerciseId ?? value.exerciseId) === value.exerciseId && patch.metric === value.metric;
    set({ ...patch, target: same ? value.target : '' });
  };

  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className={LABEL}>
        Exercise
        <ExercisePicker exercises={exercises} value={value.exerciseId} onPick={(e) => setMeasured({ exerciseId: e.id, metric: e.metric })} />
      </div>
      {value.exerciseId && (
        <div className={LABEL}>
          Measure
          <ToggleGroup type="single" variant="outline" className="w-full" aria-label="Measure" value={value.metric}
            onValueChange={(m) => m && setMeasured({ metric: m as Metric })}>
            <ToggleGroupItem className="flex-1" value="e1rm">1-rep max (kg)</ToggleGroupItem>
            <ToggleGroupItem className="flex-1" value="reps">Most reps in a set</ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
      <div className="grid grid-cols-[2fr_3fr] gap-3">
        <label className={LABEL}>
          Target ({METRICS[value.metric].unit})
          <Input type="number" inputMode="decimal" min="1" step="any" required value={value.target} onChange={(e) => set({ target: e.target.value })} />
        </label>
        <label className={LABEL}>
          By
          <Input type="date" required min={localDate()} value={value.deadline} onChange={(e) => set({ deadline: e.target.value })} />
        </label>
      </div>
      {children}
    </form>
  );
}

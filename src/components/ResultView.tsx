import Verdict from './Verdict.tsx';
import { noteText } from '../lib/copy.ts';
import type { Checked } from '../hooks/useForecast.ts';
import Stats from './Stats.tsx';
import ProgressChart from './ProgressChart.tsx';
import Checkpoints from './Checkpoints.tsx';

/** Everything shown after "Check my goal": verdict, numbers, chart, notes, weekly plan. */
export default function ResultView({ checked, isSaved, onSave }: { checked: Checked; isSaved: boolean; onSave: () => void }) {
  const { goal, result } = checked;
  return (
    <section className="result">
      <Verdict {...checked} />
      <Stats goal={goal} result={result} />
      <ProgressChart goal={goal} result={result} />
      {result.notes.length > 0 && (
        <div className="card">
          <h2>Worth knowing</h2>
          <ul className="notes">{result.notes.map((n) => <li key={n.kind}>{noteText(n)}</li>)}</ul>
        </div>
      )}
      <Checkpoints goal={goal} result={result} saved={isSaved} onSave={onSave} />
      <p className="method">
        How this works: one number per session (warm-ups ignored), best per week, a straight-line trend through
        the last 8 weeks, then projected forward with progress slowing over time (about ⅔ of the straight-line
        gain after 6 months). With under 3 weeks of data it uses a typical rate instead and says so.
      </p>
    </section>
  );
}

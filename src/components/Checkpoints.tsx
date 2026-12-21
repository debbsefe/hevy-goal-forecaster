import type { Forecast } from '../lib/forecast/index.ts';
import type { Goal } from '../lib/goals.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { planText } from '../lib/copy.ts';

export default function Checkpoints({ goal, result: r, saved, onSave }: { goal: Goal; result: Forecast; saved: boolean; onSave: () => void }) {
  return (
    <div className="card">
      <div className="card-head">
        <h2>Weekly checkpoints</h2>
        <button className="secondary" onClick={onSave} disabled={saved}>
          {saved ? 'Saved ✓ tracking' : 'Save goal and track it'}
        </button>
      </div>
      <table>
        <thead><tr><th>Week</th><th>By</th><th>Hit</th><th>How</th></tr></thead>
        <tbody>
          {r.checkpoints.length > 0 ? r.checkpoints.map((c) => (
            <tr key={c.week}>
              <td>{c.week}</td>
              <td>{niceDate(c.date)}</td>
              <td><b>{fmt(c.value, goal.metric)}</b></td>
              <td>{planText(c.plan)}</td>
            </tr>
          )) : (
            <tr><td colSpan={4}>Nothing to plan: {r.verdict === 'achieved' ? 'you are already there.' : 'pick a future date.'}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

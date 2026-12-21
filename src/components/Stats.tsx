import type { Forecast } from '../lib/forecast/index.ts';
import type { Goal } from '../lib/goals.ts';
import { METRICS } from '../lib/forecast/index.ts';
import { fmt, signed } from '../lib/format.ts';

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card stat">
      <span>{label}</span>
      <b>{value}</b>
      <small>{sub}</small>
    </div>
  );
}

export default function Stats({ goal, result: r }: { goal: Goal; result: Forecast }) {
  const unit = METRICS[goal.metric].unit;
  return (
    <div className="stats">
      <Stat label="Now" value={fmt(r.current, goal.metric)} sub="best of your last 2 weeks of sessions" />
      <Stat label="Your pace" value={`${signed(r.rate)} ${unit}/wk`} sub={r.confidence === 'low' ? 'typical, not yours' : 'last 8 weeks'} />
      <Stat
        label="Pace needed"
        value={Number.isFinite(r.neededPerWeek) ? `${signed(Math.max(0, r.neededPerWeek))} ${unit}/wk` : '–'}
        sub={`${r.weeksLeft.toFixed(1)} weeks left`}
      />
      <Stat label="By deadline" value={fmt(r.projected, goal.metric)} sub="projected" />
    </div>
  );
}

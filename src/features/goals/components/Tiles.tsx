import type { Forecast } from '../../forecast/index.ts';
import type { Goal } from '../model/goals.ts';
import { atPace } from '../../../lib/copy.ts';
import { fmt, fmtCurrent, niceDate } from '../../../lib/format.ts';
import { Card } from '../../../components/ui/card.tsx';

function Tile({ label, value, sub, strong = false }: { label: string; value: string; sub: string; strong?: boolean }) {
  return (
    <Card className={`gap-1 p-4 shadow-none ${strong ? 'border-transparent bg-primary text-primary-foreground' : ''}`}>
      <span className="text-sm opacity-70">{label}</span>
      <span className="text-2xl font-semibold tracking-tight tabular-nums">{value}</span>
      <span className="text-sm opacity-70">{sub}</span>
    </Card>
  );
}

/** The goal in three numbers: now, where your pace leads, where you want to be. */
export default function Tiles({ goal, result: r }: { goal: Goal; result: Forecast }) {
  const weeks = Math.round(r.weeksLeft);
  const reached = r.verdict === 'achieved';
  const ahead = !reached && r.weeksLeft > 0; // otherwise there's nothing left to forecast
  return (
    <div className={`grid grid-cols-2 gap-4 ${ahead ? 'sm:grid-cols-3' : ''}`}>
      <div className={`grid ${ahead ? 'col-span-2 sm:col-span-1' : ''}`}><Tile strong label="Now" value={fmtCurrent(r)} sub={r.estimate ? `Estimated from your ${r.estimate.from}` : 'Best of your last 2 weeks of training'} /></div>
      {ahead && <Tile label={atPace(r)} value={fmt(r.projected, goal.metric)} sub={`By ${niceDate(goal.deadline)}`} />}
      <Tile label="Target" value={fmt(goal.target, goal.metric)} sub={reached ? 'Reached' : r.weeksLeft <= 0 ? 'Date passed' : weeks < 2 ? 'About a week left' : `${weeks} weeks left`} />
    </div>
  );
}

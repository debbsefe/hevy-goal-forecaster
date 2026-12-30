import type { ReactNode } from 'react';
import type { Checkpoint, Forecast } from '../forecast/index.ts';
import type { Goal } from './goals.ts';
import { fmt, niceDate, paceText } from '../../lib/format.ts';
import { frequencyText, paceOwner, planDetail, planShort, PROBABLY_REACHED } from '../../lib/copy.ts';
import Panel from '../../components/Panel.tsx';

/** Up to three stops on the way, evenly spread, then the target itself. */
function milestones(rows: Checkpoint[]) {
  const stops = Math.min(4, rows.length);
  return Array.from({ length: stops }, (_, i) => rows[Math.round(((i + 1) * rows.length) / stops) - 1]);
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4 py-2.5">
    <dt className="text-muted-foreground">{label}</dt>
    <dd className="text-right font-medium tabular-nums">{children}</dd>
  </div>
);

/** What it takes: the pace needed against yours, this week's set, and the stops on the way. */
export default function PlanPanel({ goal, result: r }: { goal: Goal; result: Forecast }) {
  if (r.estimate && r.weeksLeft > 0 && !r.thisWeek) return <Panel title="Your plan"><p className="text-sm">{PROBABLY_REACHED}</p></Panel>;
  if (!r.thisWeek) return null; // reached, or out of time
  const onTrack = r.verdict === 'on-track';
  const { plan, done } = r.thisWeek;
  return (
    <Panel title={onTrack ? 'Your plan' : `What it takes to reach ${fmt(goal.target, goal.metric)}`}>
      <p className="text-sm">
        {onTrack
          ? <>You need {paceText(r.neededRate, goal.metric)} from here. {paceOwner(r)} {paceText(r.rate, goal.metric)}, so keep going.</>
          : <>Gain {paceText(r.neededRate, goal.metric)}. {r.rate > 0
            ? <>{paceOwner(r)} {paceText(r.rate, goal.metric)}.</>
            : 'You haven’t been gaining lately.'}{!r.estimate && r.recentSessions < 6 && ' Training it more often is usually the first thing to try.'}</>}
      </p>
      <dl className="-mb-2 divide-y text-sm">
        <Row label="This week">
          {planShort(plan)}{done && <span className="text-good"> · done</span>}
          <span className="block font-normal text-muted-foreground">{planDetail(plan)}</span>
        </Row>
        <Row label="You’ve trained it">{frequencyText(r)}</Row>
        {milestones(r.checkpoints).map((c) => (
          <Row key={c.date} label={`By ${niceDate(c.date)}`}>{fmt(c.value, goal.metric)}</Row>
        ))}
      </dl>
      <details className="text-sm">
        <summary className="text-muted-foreground hover:text-foreground">Every week</summary>
        <table className="mt-3 w-full text-left tabular-nums">
          <thead className="text-muted-foreground"><tr><th className="py-1.5 font-normal">By</th><th className="font-normal">Reach</th><th className="font-normal">Main set</th></tr></thead>
          <tbody>
            {r.checkpoints.map((c) => (
              <tr key={c.date} className="border-t"><td className="py-1.5">{niceDate(c.date)}</td><td>{fmt(c.value, goal.metric)}</td><td>{planShort(c.plan)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </Panel>
  );
}

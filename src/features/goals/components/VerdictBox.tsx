import type { Forecast } from '../../forecast/index.ts';
import { atPace, PROBABLY_REACHED } from '../../../lib/copy.ts';
import { fmt, niceDate } from '../../../lib/format.ts';
import Notice from '../../../components/Notice.tsx';
import StatusPill from './StatusPill.tsx';

/** Is the goal being set realistic? */
export default function VerdictBox({ result: r }: { result: Forecast }) {
  const m = r.metric;
  if (r.verdict === 'achieved') return <Notice tone="good">You’ve already reached this: your recent best is {fmt(r.current, m)}.</Notice>;
  return (
    <div role="status" className="grid gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <StatusPill verdict={r.verdict} />
        {r.confidence === 'low' && <span className="text-xs text-muted-foreground">{r.estimate ? 'Rough guess' : 'Rough guess: little recent data'}</span>}
      </div>
      <p>
        {r.estimate && r.currentRaw >= r.target ? PROBABLY_REACHED
          : r.verdict === 'stalled'
          ? 'Your best hasn’t improved lately, so there’s no pace to go by. You can still set the goal and change your training.'
          : <>{atPace(r)} you’d reach about <b className="font-medium">{fmt(r.projected, m)}</b> by then.</>}
        {(r.verdict === 'stretch' || r.verdict === 'unlikely') &&
          (r.etaDate ? ` ${fmt(r.target, m)} is realistic by ${niceDate(r.etaDate)}.` : ` ${fmt(r.target, m)} is more than two years away.`)}
      </p>
    </div>
  );
}

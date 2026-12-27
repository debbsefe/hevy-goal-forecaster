import type { Forecast } from '../lib/forecast/index.ts';
import { fmt, niceDate } from '../lib/format.ts';
import Notice from './Notice.tsx';
import StatusPill from './StatusPill.tsx';

/** Is the goal being set realistic? */
export default function VerdictBox({ result: r }: { result: Forecast }) {
  const m = r.metric;
  if (r.verdict === 'achieved') return <Notice tone="good">You’ve already reached this: your recent best is {fmt(r.current, m)}.</Notice>;
  return (
    <div role="status" className="grid gap-2 rounded-lg border bg-muted/40 p-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <StatusPill verdict={r.verdict} />
        {r.confidence === 'low' && <span className="text-xs text-muted-foreground">Rough guess: little recent data</span>}
      </div>
      <p>
        {r.verdict === 'stalled'
          ? 'Your best hasn’t improved in the last 8 weeks, so there’s no pace to go by. You can still set the goal and change your training.'
          : <>At {r.confidence === 'low' ? 'a typical' : 'your'} pace you’d reach about <b className="font-medium">{fmt(r.projected, m)}</b> by then.</>}
        {(r.verdict === 'stretch' || r.verdict === 'unlikely') &&
          (r.etaDate ? ` ${fmt(r.target, m)} is realistic by ${niceDate(r.etaDate)}.` : ` ${fmt(r.target, m)} is more than two years away.`)}
      </p>
    </div>
  );
}

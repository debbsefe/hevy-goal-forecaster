import { Lightbulb } from 'lucide-react';
import { METRICS, type Forecast } from '../../forecast/index.ts';
import { CHART, chartLayout } from '../model/chart.ts';
import type { SavedGoal } from '../model/goals.ts';
import { atPace, chartHeadline, noteText, VERDICTS } from '../../../lib/copy.ts';
import { fmt, fmtCurrent, shortDate } from '../../../lib/format.ts';
import { useWidth } from '../../../hooks/useWidth.ts';
import Panel from '../../../components/Panel.tsx';

const { height: H, pad: P } = CHART;
/** Outlined in the card's colour, so labels stay readable on top of lines. */
const LABEL = 'stroke-card [paint-order:stroke] [stroke-width:4px]';
const END = {
  good: { line: 'stroke-good', dot: 'fill-good', text: 'fill-good', border: 'border-good' },
  warn: { line: 'stroke-warn', dot: 'fill-warn', text: 'fill-warn', border: 'border-warn' },
  bad: { line: 'stroke-bad', dot: 'fill-bad', text: 'fill-bad', border: 'border-bad' },
};

/** One line: what you've done, then where it leads, against the goal. The title says what it means. */
export default function ProgressChart({ goal, result: r }: { goal: SavedGoal; result: Forecast }) {
  const [box, W] = useWidth<HTMLDivElement>(720);
  const nowLabel = `Now: ${fmtCurrent(r)}`;
  const c = chartLayout(goal, r, { width: W, nowLabel, now: Date.now() });
  const colour = END[VERDICTS[r.verdict].tone];

  return (
    <Panel title={chartHeadline(goal, r)}>
      <div ref={box}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" className="block max-w-full text-xs"
          aria-label={`${goal.title}: ${fmtCurrent(r)} now, goal ${fmt(goal.target, goal.metric)}. ${chartHeadline(goal, r)}`}>
          <polygon className="fill-foreground/6" points={c.area} />
          <line className="stroke-border" x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} />
          <line className="stroke-muted-foreground" strokeDasharray="2 4" x1={P.l} x2={W - P.r} y1={c.goalY} y2={c.goalY} />
          {c.plan && <polyline className="fill-none stroke-muted-foreground/60" strokeWidth="1.5" points={c.plan} />}
          <polyline className="fill-none stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" points={c.history} />
          {c.end && <polyline className={`fill-none ${colour.line}`} strokeWidth="2.5" strokeDasharray="6 5" points={c.end.forecast} />}

          {c.sessions.map((s) => (
            <circle key={s.t} className="fill-transparent" cx={s.x} cy={s.y} r="10">
              <title>{shortDate(s.t)}: {fmt(METRICS[goal.metric].round(s.value), goal.metric)}</title>
            </circle>
          ))}
          <circle className="fill-foreground stroke-card" strokeWidth="2" cx={c.now.x} cy={c.now.y} r="6" />
          {c.end && <circle className={`stroke-card ${colour.dot}`} strokeWidth="2" cx={c.end.x} cy={c.end.y} r="6" />}

          <g className={LABEL}>
            <text className="fill-foreground font-medium" x={P.l} y={c.goalY - 9}>Goal: {fmt(goal.target, goal.metric)}</text>
            <text className="fill-foreground font-medium" x={c.now.atEdge ? P.l : c.now.x} y={c.now.labelY} textAnchor={c.now.atEdge ? 'start' : 'end'}>{nowLabel}</text>
            {c.end && <text className={`font-medium ${colour.text}`} x={W - 2} y={c.end.labelY} textAnchor="end">{fmt(r.projected, goal.metric)}</text>}
          </g>
          <g className="fill-muted-foreground">
            <text x={P.l} y={H - 8}>{shortDate(c.from)}</text>
            {c.end && c.now.roomForToday && <text x={c.now.x} y={H - 8} textAnchor="middle">Today</text>}
            <text x={W - P.r} y={H - 8} textAnchor="end">{c.end ? shortDate(c.end.t) : 'Today'}</text>
          </g>
        </svg>
        {c.end && (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            {!r.estimate && <li className="flex items-center gap-2"><span className="w-4 border-t-[2.5px] border-foreground" aria-hidden="true" />You</li>}
            <li className="flex items-center gap-2"><span className={`w-4 border-t-[2.5px] border-dashed ${colour.border}`} aria-hidden="true" />{atPace(r)}</li>
            {c.plan && <li className="flex items-center gap-2"><span className="w-4 border-t-[1.5px] border-muted-foreground/60" aria-hidden="true" />Your plan</li>}
          </ul>
        )}
      </div>
      {r.notes.length > 0 && (
        <ul className="grid gap-2 border-t pt-4 text-sm text-muted-foreground">
          {r.notes.map((n) => (
            <li key={n.kind} className="flex gap-2.5"><Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{noteText(n)}</li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

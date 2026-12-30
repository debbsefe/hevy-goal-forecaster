import { Lightbulb } from 'lucide-react';
import { deadlineEnd, gainCurve, hasRoad, METRICS, pathFor, valueAt, WEEK, type Forecast } from '../forecast/index.ts';
import type { SavedGoal } from './goals.ts';
import { atPace, chartHeadline, noteText, VERDICTS } from '../../lib/copy.ts';
import { fmt, fmtCurrent, shortDate } from '../../lib/format.ts';
import { useWidth } from '../../hooks/useWidth.ts';
import Panel from '../../components/Panel.tsx';

const H = 260, P = { l: 8, r: 10, t: 30, b: 28 };
const POINTS = 24;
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
  const now = Date.now();
  const end = deadlineEnd(goal.deadline);
  const ahead = r.verdict !== 'achieved' && end > now;
  const colour = END[VERDICTS[r.verdict].tone];

  const start = Math.min(now - 16 * WEEK, (goal.createdAt ?? now) - 4 * WEEK);
  const sessions = r.sessions.filter((s) => s.t > start);
  // An estimate has no sessions to show, so its chart starts with the goal.
  const t0 = r.estimate ? Math.min(goal.createdAt, now - WEEK) : Math.min(sessions[0]?.t ?? now, now - 4 * WEEK);
  const t1 = ahead ? end : now;
  const values = [...sessions.map((s) => s.value), goal.target, r.currentRaw, ...(ahead ? [r.projectedRaw, goal.baseline] : [])];
  const min = Math.min(...values), max = Math.max(...values);
  const lo = min - Math.max(1, (max - min) * 0.2);
  const x = (t: number) => P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - lo) / (max - lo)) * (H - P.t - P.b);

  const history = [...sessions.map((s) => `${x(s.t)},${y(s.value)}`), `${x(now)},${y(r.currentRaw)}`];
  const forecast = Array.from({ length: POINTS + 1 }, (_, i) => now + ((end - now) * i) / POINTS)
    .map((t) => `${x(t)},${y(r.currentRaw + Math.max(0, r.rate) * gainCurve((t - now) / WEEK))}`).join(' ');

  // The plan from the day the goal was set: under it is behind, over it is ahead.
  const path = pathFor(r.currentRaw, goal, now);
  const planned = ahead && hasRoad(path);
  const planStart = Math.min(end, Math.max(path.start, t0));
  const plan = Array.from({ length: POINTS + 1 }, (_, i) => planStart + ((end - planStart) * i) / POINTS)
    .map((t) => `${x(t)},${y(valueAt(path, t))}`).join(' ');

  const goalY = y(goal.target), nowY = y(r.currentRaw), endY = y(r.projectedRaw);
  // Labels go above their point, or below it where the goal line is in the way.
  const labelY = (at: number) => (at - goalY > 40 || at < goalY ? at - 12 : at + 34);
  // With the plan above it, "Now" goes underneath, clear of the plan's line.
  const nowLabelY = planned && valueAt(path, now) > r.currentRaw ? nowY + 22 : labelY(nowY);
  // It ends at the dot, unless that would push it past the left edge (about 7px a letter).
  const nowLabel = `Now: ${fmtCurrent(r)}`;
  const nowAtEdge = x(now) < nowLabel.length * 7;
  const roomForToday = x(now) - x(t0) > 90 && x(t1) - x(now) > 90;

  return (
    <Panel title={chartHeadline(goal, r)}>
      <div ref={box}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" className="block max-w-full text-xs"
          aria-label={`${goal.title}: ${fmtCurrent(r)} now, goal ${fmt(goal.target, goal.metric)}. ${chartHeadline(goal, r)}`}>
          <polygon className="fill-foreground/6" points={`${x(sessions[0]?.t ?? now)},${H - P.b} ${history.join(' ')} ${x(now)},${H - P.b}`} />
          <line className="stroke-border" x1={P.l} x2={W - P.r} y1={H - P.b} y2={H - P.b} />
          <line className="stroke-muted-foreground" strokeDasharray="2 4" x1={P.l} x2={W - P.r} y1={goalY} y2={goalY} />
          {planned && <polyline className="fill-none stroke-muted-foreground/60" strokeWidth="1.5" points={plan} />}
          <polyline className="fill-none stroke-foreground" strokeWidth="2.5" strokeLinejoin="round" points={history.join(' ')} />
          {ahead && <polyline className={`fill-none ${colour.line}`} strokeWidth="2.5" strokeDasharray="6 5" points={forecast} />}

          {sessions.map((s) => (
            <circle key={s.t} className="fill-transparent" cx={x(s.t)} cy={y(s.value)} r="10">
              <title>{shortDate(s.t)}: {fmt(METRICS[goal.metric].round(s.value), goal.metric)}</title>
            </circle>
          ))}
          <circle className="fill-foreground stroke-card" strokeWidth="2" cx={x(now)} cy={nowY} r="6" />
          {ahead && <circle className={`stroke-card ${colour.dot}`} strokeWidth="2" cx={x(end)} cy={endY} r="6" />}

          <g className={LABEL}>
            <text className="fill-foreground font-medium" x={P.l} y={goalY - 9}>Goal: {fmt(goal.target, goal.metric)}</text>
            <text className="fill-foreground font-medium" x={nowAtEdge ? P.l : x(now)} y={nowLabelY} textAnchor={nowAtEdge ? 'start' : 'end'}>{nowLabel}</text>
            {ahead && <text className={`font-medium ${colour.text}`} x={W - 2} y={labelY(endY)} textAnchor="end">{fmt(r.projected, goal.metric)}</text>}
          </g>
          <g className="fill-muted-foreground">
            <text x={P.l} y={H - 8}>{shortDate(t0)}</text>
            {ahead && roomForToday && <text x={x(now)} y={H - 8} textAnchor="middle">Today</text>}
            <text x={W - P.r} y={H - 8} textAnchor="end">{ahead ? shortDate(end) : 'Today'}</text>
          </g>
        </svg>
        {ahead && (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
            {!r.estimate && <li className="flex items-center gap-2"><span className="w-4 border-t-[2.5px] border-foreground" aria-hidden="true" />You</li>}
            <li className="flex items-center gap-2"><span className={`w-4 border-t-[2.5px] border-dashed ${colour.border}`} aria-hidden="true" />{atPace(r)}</li>
            {planned && <li className="flex items-center gap-2"><span className="w-4 border-t-[1.5px] border-muted-foreground/60" aria-hidden="true" />Your plan</li>}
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

import type { Forecast } from '../lib/forecast/index.ts';
import type { Goal } from '../lib/goals.ts';
import { METRICS, WEEK, gainCurve, deadlineEnd } from '../lib/forecast/index.ts';
import { shortDate } from '../lib/format.ts';

const W = 720, H = 260, P = { l: 44, r: 16, t: 16, b: 28 };

/** Session bests (last 6 months), recent trend, projection to the deadline, target line. Plain SVG. */
export default function ProgressChart({ goal, result: r }: { goal: Goal; result: Forecast }) {
  const now = Date.now();
  const end = deadlineEnd(goal.deadline);
  const sessions = r.sessions.filter((s) => s.t > now - 26 * WEEK);
  const t0 = Math.min(sessions[0]?.t ?? now, now - 4 * WEEK);
  const t1 = Math.max(end, now + WEEK);
  const vals = [...sessions.map((s) => s.value), goal.target, r.projected, r.currentRaw];
  const lo = Math.floor(Math.min(...vals) * 0.9);
  const hi = Math.ceil(Math.max(...vals) * 1.05);
  const x = (t: number) => P.l + ((t - t0) / (t1 - t0)) * (W - P.l - P.r);
  const y = (v: number) => H - P.b - ((v - lo) / (hi - lo || 1)) * (H - P.t - P.b);
  const round = METRICS[goal.metric].round;

  const gridValues = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);

  let trend = null;
  if (r.fit) {
    const a = now - 7 * WEEK;
    const fit = r.fit;
    const v = (t: number) => fit.intercept + fit.slope * ((t - now) / WEEK);
    trend = <line className="trend" x1={x(a)} y1={y(v(a))} x2={x(now)} y2={y(v(now))} />;
  }

  let projection = null;
  if (r.verdict !== 'missed' && end > now) {
    const weeks = (end - now) / WEEK;
    const pts = Array.from({ length: 25 }, (_, i) => {
      const w = (weeks * i) / 24;
      return `${x(now + w * WEEK)},${y(r.currentRaw + Math.max(0, r.rate) * gainCurve(w))}`;
    });
    projection = <polyline className="proj" points={pts.join(' ')} />;
  }

  return (
    <div className="card">
      <h2>History and projection</h2>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Session bests, trend and projection to the deadline">
        {gridValues.map((v) => (
          <g key={v}>
            <line className="grid" x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} />
            <text className="axis" x={P.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text>
          </g>
        ))}
        <line className="marker" x1={x(now)} x2={x(now)} y1={P.t} y2={H - P.b} />
        <line className="marker" x1={x(end)} x2={x(end)} y1={P.t} y2={H - P.b} />
        <line className="tgt" x1={P.l} x2={W - P.r} y1={y(goal.target)} y2={y(goal.target)} />
        <text className="tgt-label" x={W - P.r} y={y(goal.target) - 6} textAnchor="end">Target {goal.target}</text>
        {trend}
        {projection}
        {sessions.map((s) => (
          <circle key={s.t} className="pt" cx={x(s.t)} cy={y(s.value)} r="3.5">
            <title>{shortDate(s.t)}: {round(s.value)}</title>
          </circle>
        ))}
        <text className="axis" x={x(t0)} y={H - 8} textAnchor="start">{shortDate(t0)}</text>
        <text className="axis" x={x(now)} y={H - 8} textAnchor="middle">Today</text>
        <text className="axis" x={x(end)} y={H - 8} textAnchor="end">{shortDate(end)}</text>
      </svg>
      <div className="legend">
        <span><i className="dot" />Session best</span>
        <span><i className="line" />Your trend</span>
        <span><i className="dash" />Projection</span>
        <span><i className="target" />Target</span>
      </div>
    </div>
  );
}

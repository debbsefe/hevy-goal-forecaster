import { WEEK, type Forecast } from '../lib/forecast/index.ts';

const W = 100, H = 32, WEEKS = 12;

/** The last 12 weeks of session bests as a small line: rising, flat or dropping. Null with too little to draw. */
export default function Sparkline({ result: r }: { result: Forecast }) {
  const from = Date.now() - WEEKS * WEEK;
  const points = r.sessions.filter((s) => s.t > from);
  if (points.length < 3) return null;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values), t0 = points[0].t;
  // At least a tenth of the level tall, so a wobble of one rep doesn't look like a cliff.
  const range = Math.max(Math.max(...values) - lo, r.currentRaw * 0.1);
  const line = points.map((p) => `${((p.t - t0) / (points.at(-1)!.t - t0)) * W},${H - ((p.value - lo) / range) * H}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-10 w-28 overflow-visible" role="img" aria-label="Your last 12 weeks">
      <polyline points={line} className="fill-none stroke-foreground" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

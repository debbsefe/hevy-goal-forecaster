import type { Forecast } from '../../forecast/index.ts';
import { SPARK, sparkline } from '../model/chart.ts';

/** The last 12 weeks of session bests as a small line: rising, flat or dropping. Null with too little to draw. */
export default function Sparkline({ result: r }: { result: Forecast }) {
  const line = sparkline(r, Date.now());
  if (!line) return null;
  return (
    <svg viewBox={`0 0 ${SPARK.width} ${SPARK.height}`} preserveAspectRatio="none" className="h-10 w-28 overflow-visible" role="img" aria-label="Your last 12 weeks">
      <polyline points={line} className="fill-none stroke-foreground" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

import { METRICS, type Metric } from './forecast/index.ts';

export const fmt = (value: number, metric: Metric) => `${value} ${METRICS[metric].unit}`;

export const niceDate = (iso: string) =>
  new Date(iso.slice(0, 10) + 'T12:00:00Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const signed = (v: number, digits = 1) => (v > 0 ? '+' : '') + v.toFixed(digits);

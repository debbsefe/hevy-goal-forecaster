import { METRICS, type Forecast, type Metric } from '../features/forecast/index.ts';

/** The space doesn't break, so a number never ends up on a different line from its unit. */
export const fmt = (value: number, metric: Metric) => `${value}\u00a0${metric === 'reps' && value === 1 ? 'rep' : METRICS[metric].unit}`;

/** The current level; one worked out from another exercise gets a "~". */
const about = (r: Forecast) => (r.estimate && !r.estimate.typed ? '~' : '');
export const currentText = (r: Forecast) => `${about(r)}${r.current}`;
export const fmtCurrent = (r: Forecast) => `${about(r)}${fmt(r.current, r.metric)}`;

/** 16 Mar 2027; the year is left out when it's this year. */
export const niceDate = (iso: string) => {
  const date = new Date(iso.slice(0, 10) + 'T12:00:00');
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year });
};

export const shortDate = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/** A change with its sign, e.g. +1.5 kg. */
export const fmtChange = (change: number, metric: Metric) => {
  const v = METRICS[metric].round(change);
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), metric)}`;
};

/** A rate in words: "1.2 kg a week", "a rep about every 2.5 weeks". */
export function paceText(rate: number, metric: Metric) {
  if (metric === 'reps') {
    const weeks = Math.round(2 / rate) / 2; // to the half week
    return weeks > 1 ? `a rep about every ${weeks} weeks` : `about ${rate.toFixed(1)} reps a week`;
  }
  return `about ${rate.toFixed(1)} kg a week`;
}

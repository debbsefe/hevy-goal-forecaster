// The words for what forecast.ts returns as data. Change wording here, not in the maths.
import type { ForecastError, Note, Plan } from './forecast/index.ts';
import { PROVIDER } from '../../shared/provider.ts';

export const FORECAST_ERRORS: Record<ForecastError, string> = {
  'no-history': `No history yet: log a set of this exercise in ${PROVIDER} to get a forecast.`,
  'no-weighted-sets':
    'No sets with weight (and 12 reps or fewer) logged for this exercise, so there is no 1-rep max to estimate. Try "Most reps in one set" instead.',
  'no-sets': `No working sets logged for this exercise yet. Log a max-effort set in ${PROVIDER} first.`,
};

export function noteText(n: Note): string {
  switch (n.kind) {
    case 'little-data':
      return `Only ${n.weeks} week(s) of data in the last ${n.trendWeeks} weeks, so this uses a typical rate for someone at your level, not your own trend.`;
    case 'long-break':
      return `Your last session was ${n.days} days ago. Expect to be a bit below your old best when you restart.`;
    case 'flat':
      return `Your best has been flat or dropping over the last ${n.trendWeeks} weeks. Change something (more frequency, a new rep scheme) before expecting progress.`;
  }
}

export function planText(p: Plan): string {
  if (p.metric === 'reps') return `1 max set aiming for ${p.top}, then 3 sets of ${p.backOff}. Twice a week.`;
  return `Top set of ${p.kgFor5} kg × 5 (or ${p.kgFor3} kg × 3), then 3 back-off sets at ~85%.`;
}

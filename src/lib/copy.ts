// The words for what forecast.ts returns as data. Change wording here, not in the maths.
import { METRICS, type Forecast, type ForecastError, type GoalInput, type Note, type Plan, type Verdict } from './forecast/index.ts';
import { fmt, niceDate } from './format.ts';
import { PROVIDER } from '../../shared/provider.ts';

export const FORECAST_ERRORS: Record<ForecastError, string> = {
  'no-history': `No history yet: log a set of this exercise in ${PROVIDER} to get a forecast.`,
  'no-weighted-sets':
    'No sets with weight (and 12 reps or fewer) logged for this exercise, so there is no 1-rep max to estimate. Try "Most reps in one set" instead.',
  'no-sets': `No working sets logged for this exercise yet. Log a max-effort set in ${PROVIDER} first.`,
};

export const STORAGE_ERROR = 'Couldn’t save in this browser, its storage may be full. Remove a goal or use one of our photos, then try again.';

export type Tone = 'good' | 'warn' | 'bad';

/** `label` while a goal is being set, `status` once it's tracked. */
export const VERDICTS: Record<Verdict, { label: string; status: string; tone: Tone }> = {
  'on-track': { label: 'On track', status: 'On track', tone: 'good' },
  stretch: { label: 'Stretch', status: 'Stretch', tone: 'warn' },
  unlikely: { label: 'Unlikely by then', status: 'Behind', tone: 'bad' },
  stalled: { label: 'Stalled', status: 'Stalled', tone: 'bad' },
  achieved: { label: 'Already reached', status: 'Reached', tone: 'good' },
  missed: { label: 'Date passed', status: 'Date passed', tone: 'bad' },
};

/** What the chart shows, in one sentence. */
export function chartHeadline(goal: GoalInput, r: Forecast): string {
  const short = METRICS[goal.metric].round(goal.target - r.projected);
  const gap = short > 0 ? `${fmt(short, goal.metric)} short of your goal` : 'just short of your goal';
  const by = niceDate(goal.deadline);
  switch (r.verdict) {
    case 'achieved': return 'Your progress';
    case 'missed': return `The date passed ${gap}`;
    case 'on-track': return `At your pace you’ll reach your goal by ${by}`;
    case 'stalled': return `Without progress you’ll be ${gap} on ${by}`;
    default: return `At your pace you’ll be ${gap} on ${by}`;
  }
}

/** Why a goal needs a decision, in a few words. */
export function decisionText(goal: GoalInput, r: Forecast): string {
  if (r.verdict === 'missed') return `Date passed at ${fmt(r.current, goal.metric)} of ${fmt(goal.target, goal.metric)}`;
  if (r.verdict === 'stalled') return 'No recent progress';
  return `Heading for ${fmt(r.projected, goal.metric)}, not ${fmt(goal.target, goal.metric)}`;
}

export function noteText(n: Note): string {
  switch (n.kind) {
    case 'little-data':
      return `Only ${n.weeks} week(s) of data in the last ${n.trendWeeks} weeks, so this uses a typical rate for someone at your level, not your own trend.`;
    case 'long-break':
      return `Your last session was ${n.days} days ago. Expect to be a bit below your old best when you restart.`;
    case 'flat':
      return 'Your best has been flat or dropping lately. Change something (more frequency, a new rep scheme) before expecting progress.';
  }
}

export function planText(p: Plan): string {
  if (p.metric === 'reps') return `1 max set aiming for ${p.top}, then 3 sets of ${p.backOff}. Twice a week.`;
  return `Top set of ${p.kgFor5} kg × 5 (or ${p.kgFor3} kg × 3), then 3 back-off sets at ~85%.`;
}

/** The plan's main set in a few words. */
export function planShort(p: Plan): string {
  return p.metric === 'reps' ? `${p.top} reps` : `${p.kgFor5} kg × 5`;
}

/** What goes with that set. */
export function planDetail(p: Plan): string {
  return p.metric === 'reps' ? `In one set, then 3 sets of ${p.backOff}` : `Or ${p.kgFor3} kg × 3, then 3 sets at ~85%`;
}

/** How often the exercise was trained lately, from the history. */
export function frequencyText({ recentSessions: n }: Forecast): string {
  if (n === 0) return 'Not in the last 4 weeks';
  return `${n === 1 ? 'Once' : `${n} times`} in the last 4 weeks`;
}

export const METHOD =
  'Each session counts as one number: your best working set. Your best week by week over the last 8 weeks gives your ' +
  'pace, and the forecast carries it forward with progress slowing over time (about two thirds of the straight-line ' +
  'gain after 6 months). With under 3 weeks of data it uses a typical pace instead, and says so.';

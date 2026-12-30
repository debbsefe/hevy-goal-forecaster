// The words for what forecast.ts returns as data. Change wording here, not in the maths.
import { daysSince, LONG_BREAK_DAYS, METRICS, shownLevel, type Estimate, type Forecast, type ForecastError, type GoalInput, type Metric, type Note, type Plan, type Verdict } from '../features/forecast/index.ts';
import { fmt, fmtCurrent, niceDate } from './format.ts';
import { PROVIDER } from '../../shared/provider.ts';

export const FORECAST_ERRORS: Record<ForecastError, string> = {
  'no-history': `No history yet: log a set of this exercise in ${PROVIDER} to get a forecast.`,
  'no-weighted-sets':
    'No sets with weight (and 12 reps or fewer) logged for this exercise, so there is no 1-rep max to estimate. Try "Most reps in one set" instead.',
  'no-sets': `No working sets logged for this exercise yet. Log a max-effort set in ${PROVIDER} first.`,
};

/** Why a level is estimated instead of read from the exercise's own history. */
export const ESTIMATE_REASONS: Record<ForecastError, string> = {
  'no-history': 'You haven’t logged this exercise yet.',
  'no-weighted-sets': 'You have no sets with weight and 12 reps or fewer for this exercise yet. To go by the sets you have, try “Most reps in a set”.',
  'no-sets': 'You have no working sets for this exercise yet.',
};

/** What to type for "your best right now". */
export const BEST_HINTS: Record<Metric, string> = {
  reps: 'How many could you do in one set? A guess is fine, and so is 0.',
  e1rm: 'What’s the most you could lift once? A guess is fine.',
};

/** For an estimate at or over the target. */
export const PROBABLY_REACHED = 'You can probably do this already. Log a set to find out, or aim higher.';

/** The exercise an estimate comes from, with its date if that was a while ago. */
const estimateSource = ({ from = '', lastDone }: Estimate) =>
  lastDone && daysSince(lastDone) > LONG_BREAK_DAYS ? `${from} (last done ${niceDate(lastDone)})` : from;

/** Where the level comes from while a goal is being set. */
export const estimateText = (estimate: Estimate, metric: Metric) =>
  estimate.typed ? `Going by your number, at ${estimate.from ? `the pace of your ${estimate.from}` : 'a typical pace'}.`
  : metric === 'reps' && shownLevel(estimate.level, metric) < 1
    ? `Going by your ${estimateSource(estimate)}, you’re not at your first rep yet.`
    : `Estimated from your ${estimateSource(estimate)}: about ${fmt(shownLevel(estimate.level, metric), metric)} now.`;

/** Where the level of a saved goal comes from. */
export const levelSource = ({ estimate }: Forecast) =>
  !estimate ? 'Best of your last 2 weeks of training' : estimate.typed ? 'The number you gave' : `Estimated from your ${estimate.from}`;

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

/** Only an estimate says the goal was reached. */
const unconfirmed = (goal: GoalInput, r: Forecast) => r.estimate !== null && METRICS[goal.metric].round(goal.target - r.projected) <= 0;

/** What the chart shows, in one sentence. */
export function chartHeadline(goal: GoalInput, r: Forecast): string {
  const short = METRICS[goal.metric].round(goal.target - r.projected);
  const gap = short > 0 ? `${fmt(short, goal.metric)} short of your goal` : 'just short of your goal';
  const by = niceDate(goal.deadline);
  const pace = atPace(r);
  switch (r.verdict) {
    case 'achieved': return 'Your progress';
    case 'missed': return unconfirmed(goal, r) ? 'The date passed without a logged set to confirm your goal' : `The date passed ${gap}`;
    case 'on-track': return `${pace} you’ll reach your goal by ${by}`;
    case 'stalled': return `Without progress you’ll be ${gap} on ${by}`;
    default: return `${pace} you’ll be ${gap} on ${by}`;
  }
}

/** Why a goal needs a decision, in a few words. */
export function decisionText(goal: GoalInput, r: Forecast): string {
  if (r.verdict === 'missed' && unconfirmed(goal, r)) return 'Date passed, no logged set to confirm it';
  if (r.verdict === 'missed') return `Date passed at ${fmtCurrent(r)} of ${fmt(goal.target, goal.metric)}`;
  if (r.verdict === 'stalled') return 'No recent progress';
  return `Heading for ${fmt(r.projected, goal.metric)}, not ${fmt(goal.target, goal.metric)}`;
}

export function noteText(n: Note): string {
  switch (n.kind) {
    case 'estimated':
      if (n.typed) return `${ESTIMATE_REASONS[n.problem]} This goes by the number you gave and ${n.from ? `the pace of your ${n.from}` : 'a typical pace'}, until your first set that counts.`;
      return `${ESTIMATE_REASONS[n.problem]} Your level and pace are estimated from your ${n.from}, until your first set that counts.`;
    case 'little-data':
      return `Only ${n.weeks} week(s) of data in the last ${n.trendWeeks} weeks, so this uses a typical rate for someone at your level, not your own trend.`;
    case 'long-break':
      if (n.exercise) return `You last did ${n.exercise} ${n.days} days ago, so the estimate may be too high.`;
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
  if (p.metric === 'reps' && p.top < 1) return 'Build-up sets';
  return p.metric === 'reps' ? fmt(p.top, 'reps') : `${p.kgFor5} kg × 5`;
}

/** What goes with that set. */
export function planDetail(p: Plan): string {
  if (p.metric === 'reps' && p.top < 1) return 'Assisted or slow-lowering reps, 3 sets of 5';
  return p.metric === 'reps' ? `In one set, then 3 sets of ${p.backOff}` : `Or ${p.kgFor3} kg × 3, then 3 sets at ~85%`;
}

/** Whose pace the forecast uses: a related exercise's, a typical one, or your own. */
const PACE = {
  estimated: { at: 'At the estimated pace', is: 'Your estimated pace is' },
  typical: { at: 'At a typical pace', is: 'A typical pace is' },
  own: { at: 'At your pace', is: 'Your pace is' },
};
const paceWords = (r: Forecast) => PACE[r.estimate?.from ? 'estimated' : r.confidence === 'low' ? 'typical' : 'own'];
export const atPace = (r: Forecast) => paceWords(r).at;
export const paceOwner = (r: Forecast) => paceWords(r).is;

/** How often the exercise was trained lately, from the history. */
export function frequencyText({ recentSessions: n, problem }: Forecast): string {
  if (problem) return problem === 'no-history' ? 'Not yet' : 'No sets that count yet';
  if (n === 0) return 'Not in the last 4 weeks';
  return `${n === 1 ? 'Once' : `${n} times`} in the last 4 weeks`;
}

export const METHOD =
  'Each session counts as one number: your best working set. Your best week by week over the last 8 weeks gives your ' +
  'pace, and the forecast carries it forward with progress slowing over time (about two thirds of the straight-line ' +
  'gain after 6 months). With under 3 weeks of data it uses a typical pace instead, and says so. For an exercise you have never logged, it ' +
  'estimates your level and pace from a related one you have, or asks for your best right now.';

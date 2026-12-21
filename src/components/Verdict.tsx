import type { ReactNode } from 'react';
import { fmt, niceDate } from '../lib/format.ts';
import type { Checked } from '../hooks/useForecast.ts';
import type { Confidence, Tracking, Verdict as VerdictCode } from '../lib/forecast/index.ts';

const CONFIDENCE: Record<Confidence, string> = {
  good: 'Based on your last 8 weeks',
  fair: 'Based on a few weeks of data',
  low: 'Low confidence: not enough recent data',
};

const TRACK: Record<Tracking['status'], string> = { ahead: 'ahead of plan', 'on-path': 'on plan', behind: 'behind plan' };

export default function Verdict({ goal, result: r, exercise }: Checked) {
  const m = goal.metric;
  const Eta = () => r.etaDate
    ? <> A realistic date for <b>{fmt(goal.target, m)}</b> is <b>{niceDate(r.etaDate)}</b>.</>
    : <> At this rate it's more than two years away.</>;

  const verdicts: Record<VerdictCode, [string, 'good' | 'warn' | 'bad', ReactNode]> = {
    'on-track': ['On track', 'good', <>At your current rate you'd reach about <b>{fmt(r.projected, m)}</b> by the deadline. Keep doing what you're doing.</>],
    stretch: ['Stretch', 'warn', <>You'd reach about <b>{fmt(r.projected, m)}</b> by the deadline: close, but you'll need to speed up a little.<Eta /></>],
    unlikely: ['Unlikely by then', 'bad', <>Your trend points to about <b>{fmt(r.projected, m)}</b> by the deadline.<Eta /></>],
    stalled: ['Stalled', 'bad', <>Your best hasn't improved recently, so there's no trend to project. Change your training first, then check again.</>],
    achieved: ['Already there', 'good', <>Your recent best is <b>{fmt(r.current, m)}</b>. Time for a bigger goal.</>],
    missed: ['Deadline passed', 'bad', <>Pick a date in the future.</>],
  };
  const [label, tone, text] = verdicts[r.verdict];

  return (
    <div className={`card verdict ${tone}`}>
      <div className="verdict-top">
        <span className={`pill ${tone}`}>{label}</span>
        <span className="conf">{CONFIDENCE[r.confidence]}</span>
      </div>
      <h2>{exercise.title}: {fmt(goal.target, m)} by {niceDate(goal.deadline)}</h2>
      <p>{text}</p>
      {r.tracking && (
        <p className={`track ${r.tracking.status}`}>
          Week {r.tracking.weeksIn} of your goal: you're <b>{TRACK[r.tracking.status]}</b> (planned{' '}
          {fmt(r.tracking.expected, m)} by now, you're at {fmt(r.current, m)}).
        </p>
      )}
    </div>
  );
}

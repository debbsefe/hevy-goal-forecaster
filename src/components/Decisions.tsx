import type { LoadedGoal } from '../lib/progress.ts';
import { fmt, niceDate } from '../lib/format.ts';
import { links } from '../lib/routes.ts';
import type { GoalActions } from '../pages/props.ts';
import GoalOptions from './GoalOptions.tsx';
import Panel from './Panel.tsx';
import StatusPill from './StatusPill.tsx';

/** Goals that won't be reached as they are. */
export default function Decisions({ goals, actions }: { goals: LoadedGoal[]; actions: GoalActions }) {
  return goals.map((item) => {
    const { goal, result: r } = item;
    return (
      <Panel key={goal.id} title={<a className="hover:underline" href={links.goal(goal)}>{goal.title}</a>} aside={<StatusPill verdict={r.verdict} tracked />}>
        <p className="text-sm text-muted-foreground">
          {r.verdict === 'missed' ? `The date passed with you at ${fmt(r.current, goal.metric)} of ${fmt(goal.target, goal.metric)}.`
            : r.verdict === 'stalled' ? `No progress in the last 8 weeks, so ${fmt(goal.target, goal.metric)} isn’t in reach yet.`
            : `At your pace you’ll reach ${fmt(r.projected, goal.metric)} by ${niceDate(goal.deadline)}, not ${fmt(goal.target, goal.metric)}.`}
        </p>
        <GoalOptions item={item} onChange={actions.changeGoal} onEdit={() => actions.editGoal(goal)} />
      </Panel>
    );
  });
}

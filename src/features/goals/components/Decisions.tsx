import type { LoadedGoal } from '../model/progress.ts';
import { decisionText } from '../../../lib/copy.ts';
import { links } from '../../../lib/routes.ts';
import GoalRow, { MAX_ROWS } from './GoalRow.tsx';
import Panel from '../../../components/Panel.tsx';
import StatusPill from './StatusPill.tsx';
import { Button } from '../../../components/ui/button.tsx';

/** Goals that won't be reached as they are. Each opens its goal, where it can be changed. */
export default function Decisions({ goals }: { goals: LoadedGoal[] }) {
  return (
    <Panel title="Needs a decision" aside={goals.length > MAX_ROWS
      ? <Button asChild variant="ghost" size="sm" className="-my-1 -mr-3"><a href={links.goals}>View all {goals.length}</a></Button>
      : goals.length > 0 && <span className="text-sm text-muted-foreground">{goals.length} {goals.length === 1 ? 'goal' : 'goals'}</span>}>
      {goals.length === 0 && <p className="text-sm text-muted-foreground">Nothing right now. Your goals are fine as they are.</p>}
      <ul className="-my-1 grid gap-1">
        {goals.slice(0, MAX_ROWS).map(({ goal, result }) => (
          <GoalRow key={goal.id} goal={goal} detail={decisionText(goal, result)}><StatusPill verdict={result.verdict} tracked /></GoalRow>
        ))}
      </ul>
    </Panel>
  );
}

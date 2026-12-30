import { alternatives } from '../forecast/index.ts';
import type { LoadedGoal } from './progress.ts';
import { fmt, niceDate } from '../../lib/format.ts';
import type { ChangeGoal } from './ChangeGoalDialog.tsx';
import { Button } from '../../components/ui/button.tsx';

/** Ways to change a goal so it fits your pace. Each opens a summary to confirm first. */
export default function GoalOptions({ item, onChange, onEdit }: {
  item: LoadedGoal;
  onChange: (change: ChangeGoal) => void;
  onEdit: () => void;
}) {
  const { goal } = item;
  const { target, deadline } = alternatives(item.result);
  return (
    <div className="flex flex-wrap gap-2">
      {target !== null && <Button variant="outline" onClick={() => onChange({ item, to: { target } })}>Lower target to {fmt(target, goal.metric)}</Button>}
      {deadline && <Button variant="outline" onClick={() => onChange({ item, to: { deadline } })}>Move date to {niceDate(deadline)}</Button>}
      {target === null && !deadline && <Button variant="outline" onClick={onEdit}>Change goal</Button>}
    </div>
  );
}

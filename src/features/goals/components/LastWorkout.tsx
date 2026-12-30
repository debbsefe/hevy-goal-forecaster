import { useState } from 'react';
import { METRICS, type LastSession } from '../../forecast/index.ts';
import type { SavedGoal } from '../model/goals.ts';
import { lastWorkout, type LoadedGoal } from '../model/progress.ts';
import { fmt, fmtChange, niceDate } from '../../../lib/format.ts';
import GoalRow, { MAX_ROWS } from './GoalRow.tsx';
import Panel from '../../../components/Panel.tsx';
import { Button } from '../../../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../../components/ui/dialog.tsx';

type Item = LastSession & { goal: SavedGoal };

function changeText({ goal, change }: Item) {
  if (change === null) return 'Your first one';
  const moved = METRICS[goal.metric].round(change);
  if (moved > 0) return <span className="text-good">{fmtChange(change, goal.metric)} on your recent best</span>;
  return moved < 0 ? `${fmtChange(change, goal.metric)} from your recent best` : 'Same as your recent best';
}

const Rows = ({ items }: { items: Item[] }) => (
  <ul className="-my-1 grid gap-1">
    {items.map((item) => (
      <GoalRow key={item.goal.id} goal={item.goal} detail={changeText(item)}>
        <span className="font-medium whitespace-nowrap tabular-nums">{fmt(METRICS[item.goal.metric].round(item.value), item.goal.metric)}</span>
      </GoalRow>
    ))}
  </ul>
);

/** Did the last session move your goals? */
export default function LastWorkout({ goals }: { goals: LoadedGoal[] }) {
  const [all, setAll] = useState(false);
  const last = lastWorkout(goals);
  if (!last) return null;
  return (
    <Panel title={<>Your last workout <span className="ml-1 text-sm font-normal text-muted-foreground">{niceDate(last.date)}</span></>}
      aside={last.items.length > MAX_ROWS && <Button variant="ghost" size="sm" className="-my-1 -mr-3" onClick={() => setAll(true)}>View all {last.items.length}</Button>}>
      <Rows items={last.items.slice(0, MAX_ROWS)} />
      <Dialog open={all} onOpenChange={setAll}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogTitle>Your last workout</DialogTitle>
          <DialogDescription>{niceDate(last.date)}, for the exercises you have goals for.</DialogDescription>
          <Rows items={last.items} />
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

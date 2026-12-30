import { startGoal, type Goal, type SavedGoal } from './goals.ts';
import type { LoadedGoal } from './progress.ts';
import { fmt, niceDate } from '../../lib/format.ts';
import { VERDICTS } from '../../lib/copy.ts';
import { Button } from '../../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../../components/ui/dialog.tsx';

/** One suggested change: a target or a date that fits your pace. */
export interface ChangeGoal { item: LoadedGoal; to: { target: number } | { deadline: string } }

function Change({ label, from, to }: { label: string; from: string; to: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{from === to ? `${from}, no change` : <>{from} <span aria-label="to">→</span> {to}</>}</dd>
    </div>
  );
}

/** Shows exactly what a suggested change does before making it. */
export default function ChangeGoalDialog({ change: { item, to }, onConfirm, onClose }: {
  change: ChangeGoal;
  onConfirm: (goal: SavedGoal) => void;
  onClose: () => void;
}) {
  const { goal, result } = item;
  const next: Goal = { ...goal, ...to };
  const lower = 'target' in to;
  const target = (g: Goal) => fmt(g.target, g.metric);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="leading-snug">{lower ? `Lower the target to ${target(next)}?` : `Move the date to ${niceDate(next.deadline)}?`}</DialogTitle>
        <DialogDescription>{goal.title}. Your weekly targets start again from today’s level. Your history stays.</DialogDescription>
        <dl className="divide-y border-y text-sm">
          <Change label="Target" from={target(goal)} to={target(next)} />
          <Change label="Date" from={niceDate(goal.deadline)} to={niceDate(next.deadline)} />
          <Change label="Status" from={VERDICTS[result.verdict].status} to={VERDICTS['on-track'].status} />
        </dl>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Keep {lower ? target(goal) : niceDate(goal.deadline)}</Button>
          <Button onClick={() => onConfirm(startGoal(next, { title: goal.title, currentLevel: result.currentRaw, estimate: result.estimate, id: goal.id }))}>
            {lower ? 'Lower target' : 'Move date'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

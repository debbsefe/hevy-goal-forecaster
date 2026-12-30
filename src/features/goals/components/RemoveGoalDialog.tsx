import type { SavedGoal } from '../model/goals.ts';
import { fmt, niceDate } from '../../../lib/format.ts';
import { PROVIDER } from '../../../../shared/provider.ts';
import { Button } from '../../../components/ui/button.tsx';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '../../../components/ui/dialog.tsx';

/** Asks before a goal is removed. */
export default function RemoveGoalDialog({ goal, onConfirm, onClose }: { goal: SavedGoal; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="leading-snug">Remove this goal?</DialogTitle>
        <DialogDescription>
          {goal.title}, {fmt(goal.target, goal.metric)} by {niceDate(goal.deadline)}. Its weekly targets go too. Your workouts in {PROVIDER} stay.
        </DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Keep goal</Button>
          <Button variant="destructive" onClick={onConfirm}>Remove goal</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

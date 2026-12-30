import type { ChangeGoal } from '../features/goals/ChangeGoalDialog.tsx';
import type { Account } from '../features/account/useAccount.ts';
import type { Draft, SavedGoal } from '../features/goals/goals.ts';
import type { GoalProgress } from '../features/goals/progress.ts';

/** What a page can ask for. Each opens a dialog first. */
export interface GoalActions {
  newGoal: (prefill?: Partial<Draft>) => void;
  editGoal: (goal: SavedGoal) => void;
  changeGoal: (change: ChangeGoal) => void;
  chooseCover: (goal: SavedGoal) => void;
  removeGoal: (goal: SavedGoal) => void;
}

/** What every signed-in page gets. */
export interface PageProps {
  account: Account;
  progress: GoalProgress[];
  actions: GoalActions;
}

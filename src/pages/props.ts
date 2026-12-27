import type { ChangeGoal } from '../components/ChangeGoalDialog.tsx';
import type { Account } from '../hooks/useAccount.ts';
import type { Draft, SavedGoal } from '../lib/goals.ts';
import type { GoalProgress } from '../lib/progress.ts';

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

import { fmt, niceDate } from '../lib/format.ts';
import { goalKey, type SavedGoal } from '../lib/goals.ts';

export default function SavedGoals({ goals, onOpen, onRemove }: {
  goals: SavedGoal[];
  onOpen: (g: SavedGoal) => void;
  onRemove: (g: SavedGoal) => void;
}) {
  if (!goals.length) return null;
  return (
    <>
      <h3>Saved goals</h3>
      <div className="chips">
        {goals.map((g) => (
          <span className="chip" key={goalKey(g)}>
            <button type="button" onClick={() => onOpen(g)}>
              {g.title}: {fmt(g.target, g.metric)} by {niceDate(g.deadline)}
            </button>
            <button type="button" aria-label={`Remove ${g.title} goal`} onClick={() => onRemove(g)}>×</button>
          </span>
        ))}
      </div>
    </>
  );
}

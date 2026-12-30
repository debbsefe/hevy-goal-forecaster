import type { ReactNode } from 'react';
import type { SavedGoal } from '../model/goals.ts';
import { links } from '../../../lib/routes.ts';
import Cover from '../../covers/components/Cover.tsx';

/** Rows shown in Home's cards, so the two stay the same height. */
export const MAX_ROWS = 3;

/** One goal in a card's list: its picture, a line about it, and something at the end. Opens the goal. */
export default function GoalRow({ goal, detail, children }: { goal: SavedGoal; detail: ReactNode; children: ReactNode }) {
  return (
    <li>
      <a href={links.goal(goal)} className="-mx-2 flex min-h-20 items-center gap-3 rounded-lg px-2 py-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <Cover title={goal.title} cover={goal.cover} className="size-14 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{goal.title}</span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{detail}</span>
        </span>
        {children}
      </a>
    </li>
  );
}

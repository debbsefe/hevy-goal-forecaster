import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { GoalProgress } from '../model/progress.ts';
import { links } from '../../../lib/routes.ts';
import GoalCover from './GoalCover.tsx';
import { Button } from '../../../components/ui/button.tsx';

/** Every active goal as a picture, in a row that scrolls sideways once they don't fit. */
export default function GoalCovers({ goals, onNewGoal }: { goals: GoalProgress[]; onNewGoal: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const update = useCallback(() => {
    const el = row.current;
    if (el) setMore({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);
  useEffect(() => {
    if (!row.current) return;
    const observer = new ResizeObserver(update);
    observer.observe(row.current);
    return () => observer.disconnect();
  }, [update, goals.length]);

  const scroll = (direction: 1 | -1) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.current?.scrollBy({ left: direction * row.current.clientWidth * 0.7, behavior: calm ? 'auto' : 'smooth' });
  };
  const addTile = goals.length < 3;
  // Three fill a wide screen exactly. With more, a slice of the fourth shows there's more to see.
  const tile = `w-[82%] shrink-0 snap-start sm:w-[46%] ${goals.length > 3 ? 'lg:w-[30%]' : 'lg:w-auto lg:flex-1'}`;

  return (
    <section aria-labelledby="your-goals">
      <div className="mb-2 flex h-9 items-center gap-2">
        <h2 id="your-goals" className="flex-1 text-lg font-semibold tracking-tight">Your goals</h2>
        {(more.left || more.right) && (
          <span className="hidden gap-1 sm:flex">
            <Button variant="ghost" size="icon" aria-label="Earlier goals" disabled={!more.left} onClick={() => scroll(-1)}><ChevronLeft aria-hidden="true" /></Button>
            <Button variant="ghost" size="icon" aria-label="More goals" disabled={!more.right} onClick={() => scroll(1)}><ChevronRight aria-hidden="true" /></Button>
          </span>
        )}
        <Button asChild variant="ghost" className="-mr-3"><a href={links.goals}>View all</a></Button>
      </div>
      <div ref={row} onScroll={update} className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:-mx-1 md:scroll-px-1 md:px-1">
        {goals.map((g) => <GoalCover key={g.goal.id} {...g} className={tile} />)}
        {addTile && (
          <button onClick={onNewGoal} className={`${tile} flex min-h-88 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-sm font-medium text-muted-foreground outline-none hover:border-foreground/40 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring`}>
            <Plus className="size-5" aria-hidden="true" />Add another goal
          </button>
        )}
      </div>
    </section>
  );
}

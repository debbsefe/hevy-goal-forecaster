import type { ReactNode } from 'react';
import { Card } from './ui/card.tsx';

/** A card with a title; `aside` sits across from it. `strong` turns it black (white in dark mode) to stand out. */
export default function Panel({ title, aside, strong = false, children }: {
  title: ReactNode;
  aside?: ReactNode;
  strong?: boolean;
  children: ReactNode;
}) {
  return (
    <Card className={`gap-4 p-5 shadow-none ${strong ? 'border-transparent bg-primary text-primary-foreground' : ''}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}

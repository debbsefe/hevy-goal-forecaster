import type { ReactNode } from 'react';
import { Card } from './ui/card.tsx';

/** A card with a title; `aside` sits across from it. */
export default function Panel({ title, aside, children }: {
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card className="gap-4 p-5 shadow-none">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">{title}</h2>
        {aside}
      </div>
      {children}
    </Card>
  );
}

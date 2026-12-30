import { useMemo, useState } from 'react';
import type { ExerciseSummary } from '../../../../shared/api.ts';
import { searchExercises } from '../model/exerciseSearch.ts';

const MAX_SHOWN = 60; // a few hundred rows would be slow to scan; typing narrows it down

/** The exercise list: what's typed, what matches, whether it's open, and which row is highlighted. */
export function useExerciseSearch(exercises: ExerciseSummary[] | null, value: string) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const groups = useMemo(() => searchExercises(exercises ?? [], query), [exercises, query]);
  const recent = groups.recent.slice(0, MAX_SHOWN);
  const rest = groups.rest.slice(0, Math.max(0, MAX_SHOWN - recent.length));
  const shown = [...recent, ...rest];

  return {
    query, open, active, recent, rest, shown,
    hidden: groups.recent.length + groups.rest.length - shown.length,
    selected: exercises?.find((e) => e.id === value) ?? null,
    show: () => setOpen(true),
    highlight: setActive,
    /** Moves the highlight up or down, opening the list when going down. */
    move(by: 1 | -1) {
      if (by > 0) setOpen(true);
      setActive((a) => (by > 0 ? Math.min(a + 1, shown.length - 1) : Math.max(a - 1, 0)));
    },
    type(text: string) {
      setQuery(text);
      setActive(0);
      setOpen(true);
    },
    /** Close and drop unfinished search text, so the box shows the exercise that's actually chosen. */
    dismiss() {
      setQuery('');
      setOpen(false);
    },
  };
}

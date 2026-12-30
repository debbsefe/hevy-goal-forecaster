import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ExerciseSummary } from '../../../shared/api.ts';
import { searchExercises } from './exerciseSearch.ts';
import { Input } from '../../components/ui/input.tsx';

const MAX_SHOWN = 60; // a few hundred rows would be slow to scan; typing narrows it down

const detail = (e: ExerciseSummary) =>
  [e.primaryMuscle, e.equipment && e.equipment !== 'none' ? e.equipment : null, e.custom ? 'custom' : null]
    .filter(Boolean).join(' · ').replace(/_/g, ' ');

/** Search box with a list: "Recently done" first, then every other exercise. Keyboard: ↑ ↓ Enter Esc. */
export default function ExercisePicker({ exercises, value, onPick }: {
  exercises: ExerciseSummary[] | null;
  value: string;
  onPick: (e: ExerciseSummary) => void;
}) {
  const id = useId();
  const selected = exercises?.find((e) => e.id === value) ?? null;
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => searchExercises(exercises ?? [], query), [exercises, query]);
  const recent = groups.recent.slice(0, MAX_SHOWN);
  const rest = groups.rest.slice(0, Math.max(0, MAX_SHOWN - recent.length));
  const shown = [...recent, ...rest];
  const hidden = groups.recent.length + groups.rest.length - shown.length;

  // Keep the highlighted option visible while moving with the arrow keys.
  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, id]);

  // Once an exercise is chosen (here or by opening a saved goal), drop the "pick an exercise" message.
  useEffect(() => {
    if (value) input.current?.setCustomValidity('');
  }, [value]);

  /** Close and drop unfinished search text, so the box shows the exercise that's actually chosen. */
  function dismiss() {
    setQuery('');
    setOpen(false);
  }

  function pick(e: ExerciseSummary) {
    onPick(e);
    dismiss();
    input.current?.blur();
  }

  function onKeyDown(ev: React.KeyboardEvent) {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (ev.key === 'Enter' && open && shown[active]) { ev.preventDefault(); pick(shown[active]); }
    else if (ev.key === 'Escape') dismiss();
  }

  const option = (e: ExerciseSummary, i: number) => (
    <li
      key={e.id}
      id={`${id}-${i}`}
      role="option"
      aria-selected={i === active}
      className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-md px-3 py-2 text-sm ${i === active ? 'bg-accent' : ''}`}
      onMouseDown={(ev) => { ev.preventDefault(); pick(e); }}
      onMouseEnter={() => setActive(i)}
    >
      <span>{e.title}</span>
      <small className="text-right text-xs text-muted-foreground">{detail(e)}</small>
    </li>
  );

  const placeholder = !exercises ? 'Loading exercises…' : selected ? selected.title : 'Search exercises, e.g. "bench" or "pull up"';

  return (
    <div className="relative">
      <Input
        ref={input}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        aria-label="Exercise"
        disabled={!exercises}
        placeholder={placeholder}
        className={selected && !query ? 'placeholder:text-foreground' : undefined}
        value={query}
        onChange={(ev) => { setQuery(ev.target.value); setActive(0); setOpen(true); }}
        onClick={() => setOpen(true)} // not on focus: the dialog focuses this box when it opens
        onBlur={dismiss}
        onKeyDown={onKeyDown}
      />
      {/* Keeps the form's "required" check: the visible box holds the search text, not the choice. */}
      <input className="pointer-events-none absolute bottom-0 left-0 size-px opacity-0" tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}}
        onInvalid={(ev) => {
          // Show "pick an exercise" on the visible box, not on this hidden one.
          ev.preventDefault();
          input.current?.setCustomValidity('Pick an exercise from the list.');
          input.current?.reportValidity();
          input.current?.focus();
        }} />
      {open && exercises && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg" id={`${id}-list`} role="listbox">
          {recent.length > 0 && <li className="px-3 pt-2 pb-1 text-xs text-muted-foreground" role="presentation">Recently done</li>}
          {recent.map((e, i) => option(e, i))}
          {rest.length > 0 && <li className="px-3 pt-2 pb-1 text-xs text-muted-foreground" role="presentation">{recent.length ? 'All exercises' : 'Exercises'}</li>}
          {rest.map((e, i) => option(e, recent.length + i))}
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground" role="presentation">No exercise matches “{query}”</li>}
          {hidden > 0 && <li className="px-3 py-2 text-sm text-muted-foreground" role="presentation">{hidden} more: keep typing to narrow down</li>}
        </ul>
      )}
    </div>
  );
}

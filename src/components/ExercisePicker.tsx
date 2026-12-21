import { useId, useMemo, useRef, useState } from 'react';
import type { ExerciseSummary } from '../../shared/api.ts';
import { searchExercises } from '../lib/exerciseSearch.ts';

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

  function pick(e: ExerciseSummary) {
    onPick(e);
    setQuery('');
    setOpen(false);
    input.current?.blur();
  }

  function onKeyDown(ev: React.KeyboardEvent) {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (ev.key === 'Enter' && open && shown[active]) { ev.preventDefault(); pick(shown[active]); }
    else if (ev.key === 'Escape') setOpen(false);
  }

  const option = (e: ExerciseSummary, i: number) => (
    <li
      key={e.id}
      id={`${id}-${i}`}
      role="option"
      aria-selected={i === active}
      className={i === active ? 'active' : undefined}
      onMouseDown={(ev) => { ev.preventDefault(); pick(e); }}
      onMouseEnter={() => setActive(i)}
    >
      <span>{e.title}</span>
      <small>{detail(e)}</small>
    </li>
  );

  const placeholder = !exercises ? 'Loading exercises…' : selected ? selected.title : 'Search exercises, e.g. "bench" or "pull up"';

  return (
    <div className="picker">
      <input
        ref={input}
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        aria-label="Exercise"
        disabled={!exercises}
        placeholder={placeholder}
        className={selected && !query ? 'has-value' : undefined}
        value={query}
        onChange={(ev) => { setQuery(ev.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {/* Keeps the form's "required" check: the visible box holds the search text, not the choice. */}
      <input className="picker-value" tabIndex={-1} aria-hidden="true" required value={value} onChange={() => {}} />
      {open && exercises && (
        <ul className="picker-list" id={`${id}-list`} role="listbox">
          {recent.length > 0 && <li className="picker-group" role="presentation">Recently done</li>}
          {recent.map((e, i) => option(e, i))}
          {rest.length > 0 && <li className="picker-group" role="presentation">{recent.length ? 'All exercises' : 'Exercises'}</li>}
          {rest.map((e, i) => option(e, recent.length + i))}
          {shown.length === 0 && <li className="picker-empty" role="presentation">No exercise matches “{query}”</li>}
          {hidden > 0 && <li className="picker-empty" role="presentation">{hidden} more: keep typing to narrow down</li>}
        </ul>
      )}
    </div>
  );
}

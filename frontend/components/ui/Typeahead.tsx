'use client';
import { KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';

/** Best matches first: starts with the text, then a word starts with it, then it appears anywhere. */
function rank(options: readonly string[], query: string, limit: number): string[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return options.slice(0, limit);
  const starts: string[] = [];
  const wordStarts: string[] = [];
  const contains: string[] = [];
  for (const o of options) {
    const l = o.toLowerCase();
    if (l.startsWith(needle)) starts.push(o);
    else if (l.split(/[\s/\-.]+/).some((w) => w.startsWith(needle))) wordStarts.push(o);
    else if (l.includes(needle)) contains.push(o);
  }
  return [...starts, ...wordStarts, ...contains].slice(0, limit);
}

/** Shows the part of an option that matches what was typed in bold. */
function Highlight({ text, query }: { text: string; query: string }) {
  const needle = query.trim().toLowerCase();
  const i = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<strong>{text.slice(i, i + needle.length)}</strong>{text.slice(i + needle.length)}</>;
}

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (text: string) => void;
  options: readonly string[];
  onSelect: (option: string) => void;
  placeholder?: string;
  maxLength?: number;
  hint?: string;
  /** How many suggestions to show before the list scrolls. */
  limit?: number;
  /** Tag pickers use this so pressing Enter picks a suggestion instead of submitting the form. */
  blockEnterSubmit?: boolean;
  emptyText?: string;
}

/** Text box with a suggestion list (ARIA combobox: arrow keys, Enter, Escape, mouse). */
export default function Typeahead({
  id, label, value, onChange, options, onSelect, placeholder, maxLength, hint,
  limit = 8, blockEnterSubmit = false, emptyText = 'No matches',
}: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listId = `${id}-list`;
  const matches = useMemo(() => rank(options, value, limit), [options, value, limit]);

  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  function pick(option: string) {
    onSelect(option);
    setOpen(false);
    setActive(-1);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((a) => Math.min(a + 1, matches.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && active >= 0 && matches[active]) { e.preventDefault(); pick(matches[active]); }
      else if (blockEnterSubmit) e.preventDefault();
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  const showList = open && matches.length > 0;
  const showEmpty = open && matches.length === 0 && value.trim() !== '';

  return (
    <div ref={wrapRef} className="relative">
      <label htmlFor={id} className="label">{label}</label>
      <input
        id={id}
        className="field"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-opt-${active}` : undefined}
        autoComplete="off"
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {hint && <p className="mt-1 text-xs text-stone-500">{hint}</p>}
      {showList && (
        <ul id={listId} role="listbox" aria-label={`${label} suggestions`}
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-stone-300 bg-white py-1 shadow-lg">
          {matches.map((o, i) => (
            <li key={o} id={`${id}-opt-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-3 py-2 text-sm ${i === active ? 'bg-brand-soft text-brand-dark' : 'hover:bg-stone-100'}`}>
              <Highlight text={o} query={value} />
            </li>
          ))}
        </ul>
      )}
      {showEmpty && (
        <p role="status" className="absolute z-20 mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-600 shadow-lg">{emptyText}</p>
      )}
    </div>
  );
}

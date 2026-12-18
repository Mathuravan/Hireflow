'use client';
import { KeyboardEvent, useMemo, useState } from 'react';
import Typeahead from './Typeahead';

/**
 * Multi-select chips. People can only ADD items from `options` (type to filter, click or press Enter),
 * but items already saved that are not in the list stay visible and can be removed.
 */
export default function TagPicker({ id, label, options, selected, onChange, max = 30, hint }: {
  id: string; label: string; options: readonly string[]; selected: string[]; onChange: (next: string[]) => void; max?: number; hint?: string;
}) {
  const [query, setQuery] = useState('');
  const available = useMemo(
    () => options.filter((o) => !selected.some((s) => s.toLowerCase() === o.toLowerCase())),
    [options, selected],
  );
  const full = selected.length >= max;

  function add(option: string) {
    if (full) return;
    onChange([...selected, option]);
    setQuery('');
  }
  const remove = (tag: string) => onChange(selected.filter((s) => s !== tag));

  // Backspace on an empty box removes the last chip, like most tag inputs.
  function onKeyDownCapture(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Backspace' && query === '' && selected.length > 0 && (e.target as HTMLElement).tagName === 'INPUT') {
      remove(selected[selected.length - 1]);
    }
  }

  return (
    <div onKeyDownCapture={onKeyDownCapture}>
      <Typeahead
        id={id} label={label} value={query} onChange={setQuery} options={available} onSelect={add}
        limit={200} blockEnterSubmit hint={hint}
        placeholder={full ? `Maximum of ${max} skills reached` : 'Type to search, then pick from the list'}
        emptyText="That skill is not in the list. Try a different word."
      />
      {selected.length === 0 ? (
        <p className="mt-2 text-xs text-stone-500">No skills selected yet.</p>
      ) : (
        <ul aria-label={`Selected: ${label}`} className="mt-2 flex flex-wrap gap-2">
          {selected.map((tag) => (
            <li key={tag} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-1 pl-3 pr-1 text-sm text-brand-dark">
              {tag}
              <button type="button" onClick={() => remove(tag)} aria-label={`Remove ${tag}`}
                className="flex h-5 w-5 items-center justify-center rounded-full text-base leading-none hover:bg-brand hover:text-white">×</button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1 text-xs text-stone-500">{selected.length} of {max} selected</p>
    </div>
  );
}

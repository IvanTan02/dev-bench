import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react';
import { cx } from './cx';

export interface SearchOption {
  value: string;
  label: string;
  /** Second line or muted text after the label. */
  detail?: string;
  /** Right-aligned, e.g. an offset. */
  meta?: string;
  /** Extra text that searches match (not shown). */
  keywords?: string;
}

/** Every word in the query must appear somewhere in the option. */
export function matchesQuery(option: SearchOption, query: string): boolean {
  const hay =
    `${option.label} ${option.detail ?? ''} ${option.meta ?? ''} ${option.keywords ?? ''} ${option.value}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

/**
 * A select with a search box, for long lists (time zones, languages…).
 * Keyboard: type to filter, ↑/↓ to move, Enter to pick, Esc to close.
 */
export function SearchSelect({
  value,
  options,
  onChange,
  label,
  icon: Icon,
  placeholder = 'Search',
  align = 'left',
  triggerText,
  empty = 'No matches',
}: {
  value: string;
  options: readonly SearchOption[] | (() => readonly SearchOption[]);
  onChange: (value: string) => void;
  /** Accessible name, e.g. "Time zone". */
  label: string;
  icon?: LucideIcon;
  placeholder?: string;
  align?: 'left' | 'right';
  /** What the closed trigger shows. Defaults to the selected option's label. */
  triggerText?: ReactNode;
  empty?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();

  // Options can be expensive (hundreds of zones), so they're built when the list opens.
  const [all, setAll] = useState<readonly SearchOption[]>([]);
  const shown = useMemo(() => all.filter((o) => matchesQuery(o, query)), [all, query]);
  const selectedLabel =
    triggerText ??
    (typeof options === 'function' ? value : options.find((o) => o.value === value)?.label) ??
    value;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    list.current
      ?.querySelector<HTMLElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, shown]);

  const openList = () => {
    const built = typeof options === 'function' ? options() : options;
    setAll(built);
    setQuery('');
    setActive(
      Math.max(
        0,
        built.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };

  const choose = (v: string) => {
    onChange(v);
    close();
  };
  // Keyboard users land back on the trigger, not at the top of the page.
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${typeof selectedLabel === 'string' ? selectedLabel : value}`}
        onClick={() => (open ? setOpen(false) : openList())}
        className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-control px-2.5 text-[13px] font-medium text-muted transition-colors duration-150 hover:bg-fg/8 hover:text-fg aria-expanded:bg-fg/8 aria-expanded:text-fg"
      >
        {Icon && <Icon size={16} strokeWidth={1.5} aria-hidden className="shrink-0" />}
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown size={14} strokeWidth={1.5} aria-hidden className="shrink-0" />
      </button>

      {open && (
        <div
          className={cx(
            'absolute top-full z-30 mt-1.5 w-[340px] overflow-hidden rounded-panel border border-border-strong bg-surface shadow-popover',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search size={16} strokeWidth={1.5} aria-hidden className="shrink-0 text-muted" />
            <input
              autoFocus
              role="combobox"
              aria-label={`Search ${label.toLowerCase()}`}
              aria-expanded
              aria-controls={listId}
              aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
              value={query}
              placeholder={placeholder}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  const d = e.key === 'ArrowDown' ? 1 : -1;
                  setActive((i) => Math.min(Math.max(i + d, 0), Math.max(shown.length - 1, 0)));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  const o = shown[active];
                  if (o) choose(o.value);
                } else if (e.key === 'Escape') {
                  e.stopPropagation();
                  close();
                }
              }}
              className="h-10 min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-subtle"
            />
          </div>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label}
            className="m-0 max-h-72 list-none overflow-auto p-1"
          >
            {shown.length === 0 && (
              <li className="px-3 py-6 text-center text-[13px] text-muted">{empty}</li>
            )}
            {shown.map((o, i) => {
              const selected = o.value === value;
              return (
                <li
                  key={o.value}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={selected}
                  onPointerMove={() => setActive(i)}
                  onClick={() => choose(o.value)}
                  className={cx(
                    'flex cursor-default items-center gap-2 rounded-control px-2.5 py-2',
                    i === active && 'bg-surface-2',
                  )}
                >
                  <Check
                    size={14}
                    strokeWidth={2}
                    aria-hidden
                    className={cx('shrink-0 text-accent', !selected && 'invisible')}
                  />
                  <span className="min-w-0 flex-1 truncate text-[13px]">
                    <span className={cx('text-fg', selected && 'font-medium')}>{o.label}</span>
                    {o.detail && <span className="ml-1.5 text-muted">{o.detail}</span>}
                  </span>
                  {o.meta && (
                    <span className="shrink-0 font-mono text-[12px] text-muted tabular-nums">
                      {o.meta}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

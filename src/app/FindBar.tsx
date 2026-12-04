import { type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Search, X } from 'lucide-react';
import { IconButton } from '@/ui';
import { type FindRegistry, useFindVersion } from '@/ui/find/FindContext';
import { locate, wrapIndex } from '@/ui/find/matches';

/** Imperative handle the shell uses for ⌘F / ⌘G / ⇧⌘G while the bar is open. */
export interface FindBarHandle {
  focus: () => void;
  step: (delta: 1 | -1) => void;
}

/** App-wide find (⌘F). Searches every pane the current tool registered with useFindTargets. */
export function FindBar({
  registry,
  open,
  onClose,
  ref,
}: {
  registry: FindRegistry;
  open: boolean;
  onClose: () => void;
  ref?: Ref<FindBarHandle>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  // Unwrapped; wrapped against the live match count when shown or selected, so stepping
  // before a fresh search finishes still lands on the right match.
  const [index, setIndex] = useState(0);
  const [counts, setCounts] = useState<number[]>([]);
  const version = useFindVersion(registry);
  const active = open && query !== '';
  const total = active ? counts.reduce((a, b) => a + b, 0) : 0;

  // Search all targets whenever the query, the open state or the targets' content change.
  // The targets paint highlights (an external system) and report their match counts back.
  useEffect(() => {
    const targets = registry.list();
    if (!active) {
      targets.forEach((t) => t.clear());
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- counts come from the external highlight targets
    setCounts(targets.map((t) => t.search(query)));
  }, [registry, active, query, version]);

  const select = useCallback(
    (i: number) => {
      const targets = registry.list();
      const at = locate(counts, wrapIndex(i, total));
      targets.forEach((t, ti) => {
        if (at && ti === at.target) t.select(at.local);
        else t.select(-1);
      });
    },
    [registry, counts, total],
  );

  useEffect(() => {
    if (open && total) select(index);
  }, [open, total, index, select]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => input.current?.focus(),
      step: (delta) => setIndex((i) => i + delta),
    }),
    [],
  );

  if (!open) return null;
  const shown = total ? wrapIndex(index, total) + 1 : 0;
  return (
    <div
      role="search"
      className="absolute top-14 right-6 z-20 flex items-center gap-0.5 rounded-panel border border-border-strong bg-surface py-1 pr-1 pl-3 shadow-popover"
    >
      <Search size={16} strokeWidth={1.5} className="text-muted" aria-hidden />
      <input
        ref={input}
        autoFocus
        onFocus={(e) => e.target.select()}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIndex(0);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            setIndex((i) => i + (e.shiftKey ? -1 : 1));
          }
          if (e.key === 'Escape') onClose();
        }}
        placeholder="Find in this tool"
        aria-label="Find in this tool"
        className="h-8 w-52 bg-transparent px-2 text-[13.5px] outline-none placeholder:text-subtle"
      />
      <span
        aria-live="polite"
        className="min-w-[64px] pr-1 text-right text-[12px] text-muted tabular-nums"
      >
        {query ? (total ? `${shown} of ${total}` : 'No matches') : ''}
      </span>
      <IconButton icon={ChevronUp} label="Previous match" onClick={() => setIndex((i) => i - 1)} />
      <IconButton icon={ChevronDown} label="Next match" onClick={() => setIndex((i) => i + 1)} />
      <IconButton icon={X} label="Close find" onClick={onClose} />
    </div>
  );
}

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { ChevronRight } from 'lucide-react';
import { copyText } from '@/lib/copy';
import { cx, useFindTargets, type FindTarget } from '@/ui';
import { parsePath } from './tableLogic';
import {
  childCount,
  findInRows,
  isContainer,
  keySegment,
  preview,
  visibleRows,
  type JsonNode,
  type RowMatch,
  type TreeRow,
} from './logic';

const ROW_H = 28;
const PAGE = 200; // children shown per container before "Show more"
const OVERSCAN = 12;

/** How the tree is opened: a default depth, plus the user's own toggles on top. */
export interface Expansion {
  depth: number;
  overrides: ReadonlyMap<string, boolean>;
}

export const DEFAULT_EXPANSION: Expansion = { depth: 2, overrides: new Map() };

const valueClass = (n: JsonNode) =>
  n.kind === 'string'
    ? 'text-syntax-string'
    : n.kind === 'number'
      ? 'text-syntax-number'
      : n.kind === 'boolean' || n.kind === 'null'
        ? 'text-syntax-boolean'
        : 'text-muted';

/**
 * Collapsible JSON tree. Rows are a flat, virtualized list (fixed height), so huge documents
 * stay smooth. Click a row (or press Enter) to copy its path.
 * Keyboard: ↑/↓ move, → open / first child, ← close / parent, Home/End.
 */
export function Tree({
  root,
  sortKeys,
  expansion,
  onExpansion,
  reveal,
  onSelect,
}: {
  root: JsonNode;
  sortKeys: boolean;
  expansion: Expansion;
  onExpansion: (next: Expansion) => void;
  /** Select and scroll to this path (its ancestors must already be open). New object = new request. */
  reveal?: { path: string };
  /** Called when the selected row changes (click or keyboard). */
  onSelect?: (path: string, node: JsonNode) => void;
}) {
  const [limits, setLimits] = useState<ReadonlyMap<string, number>>(new Map());
  const [active, setActiveState] = useState(0);
  const [scrollTo, setScrollTo] = useState<{ row: number } | null>(null);
  const [find, setFind] = useState<{ matches: RowMatch[]; current: number; len: number } | null>(
    null,
  );
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  const scroller = useRef<HTMLDivElement>(null);
  const baseId = useId();

  const rows = useMemo(
    () =>
      visibleRows(
        root,
        (path, depth) => expansion.overrides.get(path) ?? depth < expansion.depth,
        sortKeys,
        (path) => limits.get(path) ?? PAGE,
      ),
    [root, expansion, sortKeys, limits],
  );
  const at = Math.min(active, rows.length - 1);

  const setActive = (i: number) => {
    setActiveState(i);
    const r = rows[i];
    if (r && !r.more) onSelect?.(r.path, r.node);
  };

  // Reveal requests (from the table's nested cells). Adjusted during render; may take two passes
  // when the target sits past a container's "Show more" limit.
  // Starts unset so a request made just before the tree opens is still honoured.
  const [revealSeen, setRevealSeen] = useState<typeof reveal>(undefined);
  const [pending, setPending] = useState<string | null>(null);
  if (reveal !== revealSeen) {
    setRevealSeen(reveal);
    if (reveal) {
      setPending(reveal.path);
      const segs = parsePath(reveal.path) ?? [];
      let p = '$';
      const need = new Map(limits);
      for (const seg of segs) {
        if (typeof seg === 'number' && seg >= (need.get(p) ?? PAGE)) need.set(p, seg + PAGE);
        p += typeof seg === 'number' ? `[${seg}]` : keySegment(seg);
      }
      if (need.size !== limits.size || [...need].some(([k, v]) => limits.get(k) !== v))
        setLimits(need);
    }
  }
  if (pending) {
    const idx = rows.findIndex((r) => r.path === pending);
    if (idx >= 0) {
      setPending(null);
      setActiveState(idx);
      setScrollTo({ row: idx });
    }
  }

  // Find (⌘F) searches the rows that are showing; the target reads the latest rows through a ref.
  const rowsRef = useRef(rows);
  const listeners = useRef(new Set<() => void>());
  useEffect(() => {
    rowsRef.current = rows;
    listeners.current.forEach((l) => l());
  }, [rows]);

  const scrollToRow = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const top = i * ROW_H;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_H > el.scrollTop + el.clientHeight)
      el.scrollTop = top + ROW_H - el.clientHeight;
  };
  const scrollRef = useRef(scrollToRow);
  useEffect(() => {
    scrollRef.current = scrollToRow;
  });

  // Callbacks run only when the find bar searches (outside render).
  const [target] = useState<FindTarget>(() => {
    let matches: RowMatch[] = [];
    return {
      search(query) {
        matches = findInRows(rowsRef.current, query);
        setFind(query ? { matches, current: -1, len: query.length } : null);
        return matches.length;
      },
      select(index) {
        const m = matches[index];
        if (!m) return;
        setFind((f) => (f ? { ...f, current: index } : f));
        scrollRef.current(m.row);
      },
      clear() {
        matches = [];
        setFind(null);
      },
      subscribe(onChange) {
        listeners.current.add(onChange);
        return () => void listeners.current.delete(onChange);
      },
    };
  });
  useFindTargets([target]);

  useEffect(() => {
    const el = scroller.current;
    if (!scrollTo || !el) return;
    // Centre the revealed row so its children and context are visible.
    el.scrollTop = Math.max(0, scrollTo.row * ROW_H - el.clientHeight / 2);
    el.focus();
  }, [scrollTo]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isOpen = (r: TreeRow) =>
    isContainer(r.node) && (expansion.overrides.get(r.path) ?? r.depth < expansion.depth);

  const toggle = (r: TreeRow, open = !isOpen(r)) => {
    const overrides = new Map(expansion.overrides);
    overrides.set(r.path, open);
    onExpansion({ ...expansion, overrides });
  };

  const activate = (r: TreeRow) => {
    if (r.more) {
      const { parent } = r.more;
      setLimits((m) => new Map(m).set(parent, (m.get(parent) ?? PAGE) + 500));
    } else void copyText(r.path, `Copied ${r.path}`);
  };

  const move = (i: number) => {
    const next = Math.max(0, Math.min(rows.length - 1, i));
    setActive(next);
    scrollToRow(next);
  };

  const onKey = (e: KeyboardEvent) => {
    const r = rows[at];
    if (!r) return;
    const handled = () => e.preventDefault();
    switch (e.key) {
      case 'ArrowDown':
        handled();
        return move(at + 1);
      case 'ArrowUp':
        handled();
        return move(at - 1);
      case 'Home':
        handled();
        return move(0);
      case 'End':
        handled();
        return move(rows.length - 1);
      case 'ArrowRight':
        handled();
        if (isContainer(r.node) && !r.more) {
          if (!isOpen(r)) toggle(r, true);
          else if (childCount(r.node)) move(at + 1);
        }
        return;
      case 'ArrowLeft': {
        handled();
        if (isOpen(r)) return toggle(r, false);
        for (let i = at - 1; i >= 0; i--) if (rows[i]!.depth < r.depth) return move(i);
        return;
      }
      case 'Enter':
        handled();
        return activate(r);
    }
  };

  // Matches grouped by row for highlighting.
  const byRow = useMemo(() => {
    const m = new Map<number, (RowMatch & { i: number })[]>();
    find?.matches.forEach((x, i) => {
      const list = m.get(x.row) ?? [];
      list.push({ ...x, i });
      m.set(x.row, list);
    });
    return m;
  }, [find]);

  const mark = (text: string, row: number, field: RowMatch['field']) => {
    const ms = byRow.get(row)?.filter((m) => m.field === field);
    if (!ms?.length || !find) return text;
    const parts: ReactNode[] = [];
    let last = 0;
    for (const m of ms) {
      parts.push(text.slice(last, m.offset));
      parts.push(
        <span
          key={m.i}
          className={cx(
            'rounded-[2px]',
            m.i === find.current ? 'bg-[var(--find-current)]' : 'bg-[var(--find)]',
          )}
        >
          {text.slice(m.offset, m.offset + find.len)}
        </span>,
      );
      last = m.offset + find.len;
    }
    parts.push(text.slice(last));
    return parts;
  };

  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + height) / ROW_H) + OVERSCAN);
  const rowId = (i: number) => `${baseId}-row-${i}`;

  return (
    <div
      ref={scroller}
      role="tree"
      aria-label="JSON tree"
      tabIndex={0}
      aria-activedescendant={rows[at] ? rowId(at) : undefined}
      onKeyDown={onKey}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      className="min-h-0 flex-1 overflow-auto font-mono text-[12.5px] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--ring-soft)]"
    >
      <div className="relative" style={{ height: rows.length * ROW_H + 16 }}>
        {rows.slice(first, last).map((r, k) => {
          const i = first + k;
          const container = isContainer(r.node);
          const open = isOpen(r);
          return (
            <div
              key={r.path}
              id={rowId(i)}
              role="treeitem"
              aria-level={r.depth + 1}
              aria-expanded={container && !r.more ? open : undefined}
              aria-selected={i === at}
              title={r.more ? undefined : `${r.path} · click to copy path`}
              onClick={() => {
                setActive(i);
                activate(r);
              }}
              className={cx(
                'absolute inset-x-0 flex cursor-default items-center gap-1 pr-4 whitespace-nowrap hover:bg-surface-2',
                i === at && 'bg-surface-2',
              )}
              style={{ top: i * ROW_H + 4, height: ROW_H, paddingLeft: 12 + r.depth * 16 }}
            >
              {r.more ? (
                <span className="pl-5 font-sans text-[12.5px] text-accent-text">
                  Show {Math.min(500, r.more.hidden).toLocaleString('en-US')} more (
                  {r.more.hidden.toLocaleString('en-US')} hidden)
                </span>
              ) : (
                <>
                  {container ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      onClick={(e) => {
                        e.stopPropagation();
                        setActive(i);
                        toggle(r);
                      }}
                      className="inline-flex size-4 shrink-0 items-center justify-center rounded text-muted hover:text-fg"
                    >
                      <ChevronRight
                        size={14}
                        strokeWidth={1.75}
                        className={cx('transition-transform duration-150', open && 'rotate-90')}
                      />
                    </button>
                  ) : (
                    <span className="w-4 shrink-0" />
                  )}
                  {r.label !== undefined ? (
                    <>
                      <span className={r.labelKind === 'key' ? 'text-syntax-key' : 'text-subtle'}>
                        {mark(r.label, i, 'label')}
                      </span>
                      <span className="text-subtle">:</span>
                    </>
                  ) : (
                    <span className="text-subtle">$</span>
                  )}
                  <span className={cx('ml-1 truncate', valueClass(r.node))}>
                    {mark(preview(r.node), i, 'value')}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

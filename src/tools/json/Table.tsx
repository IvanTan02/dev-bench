import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Braces,
  ClipboardCopy,
  FileDown,
  ListTree,
  Search,
  Sheet,
  Upload,
  X,
} from 'lucide-react';
import { copyText } from '@/lib/copy';
import { saveTextFile } from '@/lib/native';
import { toast } from '@/lib/toast';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { Button, Menu, SearchSelect, cx, useFindOverride, type MenuItem } from '@/ui';
import {
  applyView,
  INDEX_COLUMN,
  exportFileName,
  rowsToJson,
  toDelimited,
  type ArrayInfo,
  type Cell,
  type Sort,
  type Table as TableData,
} from './tableLogic';

const ROW_H = 32;
const OVERSCAN = 10;
const CHAR_W = 7.6; // Geist Mono at 12.5 px

const cellClass = (c: Cell) =>
  c.kind === 'string'
    ? 'text-fg'
    : c.kind === 'number'
      ? 'text-syntax-number tabular-nums'
      : c.kind === 'boolean'
        ? 'text-syntax-boolean'
        : c.kind === 'null'
          ? 'text-subtle italic'
          : 'text-muted';

const FILTER_HELP =
  'Filter: text contains · =text exact · >10 or <10 compare · = is empty · != not empty';

/** Highlights case-insensitive `query` matches in `text`. */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const parts: ReactNode[] = [];
  let last = 0;
  for (let i = lower.indexOf(q); i !== -1; i = lower.indexOf(q, i + q.length)) {
    parts.push(text.slice(last, i));
    parts.push(
      <mark key={i} className="rounded-[2px] bg-[var(--find)] text-inherit">
        {text.slice(i, i + q.length)}
      </mark>,
    );
    last = i + q.length;
  }
  if (!parts.length) return text;
  parts.push(text.slice(last));
  return parts;
}

/**
 * Array of records as a table: global search, a filter per column, click a header to sort,
 * virtualized rows (10k+ stay smooth). Nested values open in the tree.
 */
export function Table({
  table,
  path,
  arrays,
  onPath,
  onOpen,
}: {
  table: TableData;
  /** Path of the array shown, e.g. $.users. */
  path: string;
  /** Every array in the document, for the "Rows from" picker. */
  arrays: ArrayInfo[];
  onPath: (path: string) => void;
  /** Open a nested value in the tree. */
  onOpen: (path: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(400);
  const scroller = useRef<HTMLDivElement>(null);
  const searchBox = useRef<HTMLInputElement>(null);

  // In table view, ⌘F goes to the table's own search box.
  useFindOverride(true, () => {
    searchBox.current?.focus();
    searchBox.current?.select();
  });

  const view = useDebouncedValue(
    useMemo(() => ({ search, filters, sort }), [search, filters, sort]),
  );
  const rows = useMemo(() => applyView(table, view), [table, view]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Column widths from the header and a sample of values (cheap and stable while filtering).
  const widths = useMemo(() => {
    const sample = table.rows.slice(0, 300);
    return table.columns.map((col) => {
      if (col === INDEX_COLUMN) return Math.max(56, String(table.rows.length).length * CHAR_W + 28);
      const longest = sample.reduce((m, r) => Math.max(m, r.cells[col]?.text?.length ?? 0), 0);
      return Math.round(
        Math.min(360, Math.max(96, Math.max(longest, col.length + 3) * CHAR_W + 28)),
      );
    });
  }, [table]);
  const template = widths.map((w) => `${w}px`).join(' ');
  const totalWidth = widths.reduce((a, b) => a + b, 0);

  const toggleSort = (column: string) =>
    setSort((s) =>
      s?.column !== column
        ? { column, dir: 'asc' }
        : s.dir === 'asc'
          ? { column, dir: 'desc' }
          : null,
    );

  const filtering = search.trim() !== '' || Object.values(filters).some((f) => f.trim());
  const clearAll = () => {
    setSearch('');
    setFilters({});
  };

  // Export what's showing: the filtered, sorted rows.
  const n = `${rows.length.toLocaleString('en-US')} ${rows.length === 1 ? 'row' : 'rows'}`;
  const exportItems: MenuItem[] = [
    {
      label: 'Save as CSV…',
      detail: 'For Excel, Numbers or Google Sheets',
      icon: FileDown,
      onSelect: () => {
        const fileName = exportFileName(path, 'csv');
        saveTextFile({
          fileName,
          // The BOM makes Excel read the file as UTF-8 (accents, emoji).
          contents: '\ufeff' + toDelimited(table, rows, 'csv'),
          filterName: 'CSV',
          extensions: ['csv'],
          mimeType: 'text/csv;charset=utf-8',
        }).then(
          (r) => r === 'saved' && toast(`Saved ${n} to ${fileName}`),
          (e: unknown) => toast(`Couldn't save the file. ${String(e)}`, 'error'),
        );
      },
    },
    {
      label: 'Copy as CSV',
      detail: 'Comma-separated text',
      icon: ClipboardCopy,
      onSelect: () => void copyText(toDelimited(table, rows, 'csv'), `Copied ${n} as CSV`),
    },
    {
      label: 'Copy for spreadsheets',
      detail: 'Tab-separated: paste straight into cells',
      icon: Sheet,
      onSelect: () =>
        void copyText(toDelimited(table, rows, 'tsv'), `Copied ${n} for spreadsheets`),
    },
    {
      label: 'Copy as JSON',
      detail: 'The rows exactly as written',
      icon: Braces,
      onSelect: () => void copyText(rowsToJson(rows), `Copied ${n} as JSON`),
    },
  ];

  const first = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  const last = Math.min(rows.length, Math.ceil((scrollTop + height) / ROW_H) + OVERSCAN);
  const q = view.search.trim();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Toolbar: which array, search, count, copy. */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <SearchSelect
          label="Rows from"
          icon={ListTree}
          value={path}
          options={arrays.map((a) => ({
            value: a.path,
            label: a.path,
            meta: `${a.length.toLocaleString('en-US')} ${a.length === 1 ? 'item' : 'items'}`,
          }))}
          onChange={onPath}
          placeholder="Search arrays"
          triggerText={<span className="font-mono text-[12.5px]">{path}</span>}
        />
        <label className="flex h-8 min-w-32 flex-1 items-center gap-2 rounded-control border border-border-input bg-surface px-2.5 focus-within:border-accent focus-within:shadow-[0_0_0_3px_var(--ring-soft)]">
          <Search size={16} strokeWidth={1.5} className="shrink-0 text-muted" aria-hidden />
          <input
            ref={searchBox}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && search) {
                e.stopPropagation();
                setSearch('');
              }
            }}
            aria-label="Search rows"
            placeholder="Search rows"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle"
          />
          {search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearch('')}
              className="text-muted hover:text-fg"
            >
              <X size={14} strokeWidth={1.5} aria-hidden />
            </button>
          )}
        </label>
        <span
          className="text-[12px] whitespace-nowrap text-muted tabular-nums"
          aria-live="polite"
          title={`Showing ${rows.length.toLocaleString('en-US')} of ${table.rows.length.toLocaleString('en-US')} rows`}
        >
          {filtering
            ? `${rows.length.toLocaleString('en-US')} of ${table.rows.length.toLocaleString('en-US')}`
            : `${table.rows.length.toLocaleString('en-US')} rows`}
        </span>
        <Menu label="Export" icon={Upload} items={exportItems} />
      </div>

      <div
        ref={scroller}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
        className="selectable min-h-0 flex-1 overflow-auto font-mono text-[12.5px]"
      >
        <div style={{ width: totalWidth, minWidth: '100%' }}>
          {/* Header: names (click to sort) and a filter box per column. Sticky while scrolling. */}
          <div
            role="row"
            className="sticky top-0 z-10 grid border-b border-border bg-sidebar font-sans"
            style={{ gridTemplateColumns: template }}
          >
            {table.columns.map((col) => {
              const active = sort?.column === col;
              return (
                <div key={col} role="columnheader" className="min-w-0 px-1.5 pt-1.5 pb-1">
                  <button
                    type="button"
                    onClick={() => toggleSort(col)}
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    title={`Sort by ${col}`}
                    className={cx(
                      'flex h-6 w-full min-w-0 items-center gap-1 rounded-[6px] px-1.5 text-left text-[12px] font-medium hover:bg-fg/8',
                      active ? 'text-fg' : 'text-muted',
                    )}
                  >
                    <span className="truncate">{col}</span>
                    {active &&
                      (sort.dir === 'asc' ? (
                        <ArrowUp size={12} className="shrink-0 text-accent-text" aria-hidden />
                      ) : (
                        <ArrowDown size={12} className="shrink-0 text-accent-text" aria-hidden />
                      ))}
                  </button>
                  {col !== INDEX_COLUMN && (
                    <input
                      value={filters[col] ?? ''}
                      onChange={(e) => setFilters((f) => ({ ...f, [col]: e.target.value }))}
                      aria-label={`Filter ${col}`}
                      title={FILTER_HELP}
                      placeholder="Filter"
                      spellCheck={false}
                      className={cx(
                        'mt-1 h-6 w-full rounded-[6px] border bg-surface px-1.5 font-mono text-[12px] text-fg outline-none placeholder:font-sans placeholder:text-subtle focus:border-accent',
                        filters[col]?.trim() ? 'border-accent' : 'border-border',
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {rows.length === 0 ? (
            <div className="px-5 py-10 text-center font-sans text-[13px] text-muted">
              {table.rows.length === 0 ? (
                'This array is empty.'
              ) : (
                <>
                  No rows match.
                  <div className="mt-3">
                    <Button size="sm" onClick={clearAll}>
                      Clear search and filters
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div role="rowgroup" className="relative" style={{ height: rows.length * ROW_H }}>
              {rows.slice(first, last).map((r, k) => {
                const i = first + k;
                return (
                  <div
                    key={r.index}
                    role="row"
                    className="absolute inset-x-0 grid items-center border-b border-border hover:bg-surface-2"
                    style={{ top: i * ROW_H, height: ROW_H, gridTemplateColumns: template }}
                  >
                    {table.columns.map((col) => {
                      const c = r.cells[col];
                      if (col === INDEX_COLUMN)
                        return (
                          <div key={col} role="cell" className="px-3 text-subtle tabular-nums">
                            {r.index}
                          </div>
                        );
                      if (!c) return <div key={col} role="cell" />;
                      return (
                        <div key={col} role="cell" className="min-w-0 truncate px-3" title={c.text}>
                          {c.path ? (
                            <button
                              type="button"
                              onClick={() => onOpen(c.path!)}
                              title={`Open ${c.path} in the tree`}
                              className="max-w-full truncate rounded-[4px] text-left text-muted underline decoration-border-strong underline-offset-2 hover:text-accent-text hover:decoration-current"
                            >
                              {highlight(c.text ?? '', q)}
                            </button>
                          ) : (
                            <span className={cellClass(c)}>{highlight(c.text ?? '', q)}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Shown when the document has no array to tabulate. */
export function NoTable() {
  return (
    <div className="px-5 py-10 text-center text-[13px] text-muted">
      Table view needs an array, like a list of records. This JSON has none.
    </div>
  );
}

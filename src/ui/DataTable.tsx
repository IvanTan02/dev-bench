import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { createDomFindTarget, useFindTargets } from './find';
import { sortRows } from './sortRows';
import { cx } from './cx';

export interface Column<R> {
  key: string;
  header: string;
  value: (row: R) => unknown;
  render?: (row: R) => ReactNode;
  align?: 'left' | 'right';
}

/**
 * Basic sortable table, registered with ⌘F. Row virtualization for very large tables
 * comes with the JSON table view (Phase 1).
 */
export function DataTable<R>({
  columns,
  rows,
  rowKey,
  label,
  empty = 'No rows',
}: {
  columns: Column<R>[];
  rows: readonly R[];
  rowKey: (row: R, index: number) => string;
  label: string;
  empty?: ReactNode;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // The getter runs only when find searches (outside render), so reading the ref is safe.
  // eslint-disable-next-line react-hooks/refs
  const [target] = useState(() => createDomFindTarget(() => root.current));
  useFindTargets([target]);

  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    return col ? sortRows(rows, col.value, sort.dir) : rows;
  }, [rows, columns, sort]);

  const toggle = (key: string) =>
    setSort((s) =>
      s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null,
    );

  return (
    <div ref={root} className="selectable min-h-0 overflow-auto">
      <table aria-label={label} className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr>
            {columns.map((c) => {
              const active = sort?.key === c.key;
              return (
                <th
                  key={c.key}
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className={cx(
                    'sticky top-0 h-[34px] border-b border-border bg-sidebar px-4 font-medium first:pl-5',
                    c.align === 'right' ? 'text-right' : 'text-left',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => toggle(c.key)}
                    className="inline-flex items-center gap-1 text-[12px] text-muted hover:text-fg"
                  >
                    {c.header}
                    {active &&
                      (sort.dir === 'asc' ? (
                        <ArrowUp size={12} className="text-accent-text" aria-hidden />
                      ) : (
                        <ArrowDown size={12} className="text-accent-text" aria-hidden />
                      ))}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={rowKey(r, i)} className="hover:bg-accent-subtle">
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cx(
                    'h-9 max-w-[280px] truncate border-b border-border px-4 first:pl-5 [tr:last-child>&]:border-b-0',
                    c.align === 'right' && 'text-right font-mono text-[12.5px] tabular-nums',
                  )}
                >
                  {c.render ? c.render(r) : String(c.value(r) ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <div className="px-5 py-10 text-center text-muted">{empty}</div>}
    </div>
  );
}

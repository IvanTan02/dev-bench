/** Stable sort for table rows: numbers numerically, everything else with natural string order. */
export function sortRows<R>(
  rows: readonly R[],
  get: (row: R) => unknown,
  direction: 'asc' | 'desc',
): R[] {
  const d = direction === 'asc' ? 1 : -1;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  return rows
    .map((row, i) => ({ row, i, v: get(row) }))
    .sort((a, b) => {
      const x = a.v,
        y = b.v;
      if (x == null && y == null) return a.i - b.i;
      if (x == null) return 1; // empty values last in both directions
      if (y == null) return -1;
      const c =
        typeof x === 'number' && typeof y === 'number'
          ? x - y
          : collator.compare(String(x), String(y));
      return c === 0 ? a.i - b.i : c * d;
    })
    .map((e) => e.row);
}

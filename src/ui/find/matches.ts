/** Pure helpers for app-wide find (⌘F). */

/** Start offsets of every case-insensitive, non-overlapping occurrence of `query` in `text`. */
export function findAll(text: string, query: string, limit = 10_000): number[] {
  if (!query) return [];
  const hay = text.toLowerCase();
  const needle = query.toLowerCase();
  const out: number[] = [];
  let i = hay.indexOf(needle);
  while (i !== -1 && out.length < limit) {
    out.push(i);
    i = hay.indexOf(needle, i + needle.length);
  }
  return out;
}

/** Wraps an index into [0, total). */
export function wrapIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return ((index % total) + total) % total;
}

/** Maps a global match index to a target and its local index, given each target's match count. */
export function locate(
  counts: number[],
  globalIndex: number,
): { target: number; local: number } | null {
  let rest = globalIndex;
  for (let t = 0; t < counts.length; t++) {
    const c = counts[t] ?? 0;
    if (rest < c) return { target: t, local: rest };
    rest -= c;
  }
  return null;
}

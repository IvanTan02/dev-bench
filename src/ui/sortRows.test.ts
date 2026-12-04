import { describe, expect, it } from 'vitest';
import { sortRows } from './sortRows';

const rows = [{ v: 10 }, { v: 2 }, { v: null }, { v: 33 }];

describe('sortRows', () => {
  it('sorts numbers numerically both ways with empty values last', () => {
    expect(sortRows(rows, (r) => r.v, 'asc').map((r) => r.v)).toEqual([2, 10, 33, null]);
    expect(sortRows(rows, (r) => r.v, 'desc').map((r) => r.v)).toEqual([33, 10, 2, null]);
  });
  it('uses natural order for strings and is stable', () => {
    const s = [{ v: 'item10' }, { v: 'Item2' }, { v: 'item2' }];
    expect(sortRows(s, (r) => r.v, 'asc').map((r) => r.v)).toEqual(['Item2', 'item2', 'item10']);
  });
  it('does not mutate the input', () => {
    const copy = [...rows];
    sortRows(rows, (r) => r.v, 'asc');
    expect(rows).toEqual(copy);
  });
});

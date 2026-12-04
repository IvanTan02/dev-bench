import { describe, expect, it } from 'vitest';
import { findAll, locate, wrapIndex } from './matches';

describe('findAll', () => {
  it('finds case-insensitive, non-overlapping matches', () => {
    expect(findAll('Abc abc ABC', 'abc')).toEqual([0, 4, 8]);
    expect(findAll('aaaa', 'aa')).toEqual([0, 2]);
  });
  it('handles empty input and no matches', () => {
    expect(findAll('text', '')).toEqual([]);
    expect(findAll('', 'x')).toEqual([]);
    expect(findAll('text', 'zz')).toEqual([]);
  });
  it('caps the number of matches', () => {
    expect(findAll('x'.repeat(50), 'x', 10)).toHaveLength(10);
  });
});

describe('wrapIndex', () => {
  it('wraps forwards and backwards', () => {
    expect(wrapIndex(3, 3)).toBe(0);
    expect(wrapIndex(-1, 3)).toBe(2);
    expect(wrapIndex(5, 0)).toBe(0);
  });
});

describe('locate', () => {
  it('maps a global index across targets', () => {
    expect(locate([2, 0, 3], 0)).toEqual({ target: 0, local: 0 });
    expect(locate([2, 0, 3], 2)).toEqual({ target: 2, local: 0 });
    expect(locate([2, 0, 3], 4)).toEqual({ target: 2, local: 2 });
    expect(locate([2, 0, 3], 5)).toBeNull();
    expect(locate([], 0)).toBeNull();
  });
});

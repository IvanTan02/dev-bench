import { describe, expect, it } from 'vitest';
import { appKey, clearAll, readJSON, toolKey, writeJSON, type KeyValueStore } from './storage';

function makeStore(seed: Record<string, string> = {}): KeyValueStore {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
  };
}

describe('storage keys', () => {
  it('builds versioned tool and app keys', () => {
    expect(toolKey('json', 'input')).toBe('devbench:tool:json:v1:input');
    expect(toolKey('json', 'input', 3)).toBe('devbench:tool:json:v3:input');
    expect(appKey('theme')).toBe('devbench:app:v1:theme');
  });
});

describe('readJSON / writeJSON', () => {
  it('round-trips values', () => {
    const s = makeStore();
    expect(writeJSON(s, 'k', { a: [1, 2] })).toBe(true);
    expect(readJSON(s, 'k', null)).toEqual({ a: [1, 2] });
  });

  it('falls back on missing or corrupt values', () => {
    const s = makeStore({ bad: '{not json' });
    expect(readJSON(s, 'missing', 7)).toBe(7);
    expect(readJSON(s, 'bad', 'fallback')).toBe('fallback');
  });

  it('reports a failed write instead of throwing', () => {
    const s = makeStore();
    s.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    expect(writeJSON(s, 'k', 'x')).toBe(false);
  });
});

describe('clearAll', () => {
  it('removes only DevBench keys and honours keep', () => {
    const s = makeStore({
      'devbench:tool:json:v1:input': '"x"',
      'devbench:app:v1:theme': '"dark"',
      'other:key': '1',
    });
    expect(clearAll(s, ['devbench:app:v1:theme'])).toBe(1);
    expect(s.getItem('devbench:app:v1:theme')).toBe('"dark"');
    expect(s.getItem('other:key')).toBe('1');
    expect(s.length).toBe(2);
  });
});

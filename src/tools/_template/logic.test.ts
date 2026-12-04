import { describe, expect, it } from 'vitest';
import { MAX_INPUT, textStats } from './logic';

describe('textStats', () => {
  it('counts lines, words and characters', () => {
    expect(textStats('hello world\nsecond line')).toEqual({
      ok: true,
      value: { lines: 2, words: 4, characters: 23 },
    });
  });

  it('handles empty input and Windows line endings', () => {
    expect(textStats('')).toEqual({ ok: true, value: { lines: 0, words: 0, characters: 0 } });
    expect(textStats('a\r\nb')).toMatchObject({ ok: true, value: { lines: 2 } });
  });

  it('counts emoji as one character', () => {
    expect(textStats('👍🏽')).toMatchObject({ ok: true, value: { characters: 2 } });
  });

  it('rejects input over 5 MB with a readable message', () => {
    const r = textStats('x'.repeat(MAX_INPUT + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/larger than 5 MB/);
  });
});
